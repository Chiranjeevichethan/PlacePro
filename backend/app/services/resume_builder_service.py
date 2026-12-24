"""Profile-owned resume drafts, explicit profile imports, and text PDF export."""
from datetime import datetime, timezone
import json

from ..schemas_resume_builder import ResumeDocument
from .resume_builder_store import ResumeBuilderStore


class ResumeBuilderConflict(Exception):
    pass


class ResumeBuilderInvalid(Exception):
    pass


SECTIONS = ['summary', 'education', 'skills', 'projects', 'experience', 'internships',
            'certifications', 'achievements']
PERSONAL_FIELDS = ['name', 'email', 'phone', 'location', 'linkedin', 'github', 'portfolio']
SKILL_GROUPS = ['programming_languages', 'frameworks', 'databases', 'cloud', 'ai_ml', 'web_technologies',
                'tools', 'other_skills']


def empty_document(revision=0):
    return ResumeDocument.model_validate({'revision': revision}).model_dump(mode='json')


def _nonempty(value):
    return value is not None and str(value).strip() != ''


def import_profile_document(profile):
    """Copy only explicit saved profile values; absence remains empty."""
    document = empty_document()
    personal = profile.get('personal') or {}
    for field in PERSONAL_FIELDS:
        value = personal.get(field)
        if _nonempty(value):
            document['personal'][field] = str(value)
            document['personal_sources'][field] = 'profile'

    education = profile.get('education') or {}
    if any(_nonempty(education.get(field)) for field in ('degree', 'branch', 'college', 'graduation_year', 'cgpa')):
        document['education'].append({
            'entry_id': 'profile-education-0', 'source': 'profile',
            'institution': str(education.get('college') or ''),
            'degree': str(education.get('degree') or ''),
            'field': str(education.get('branch') or ''),
            'location': '', 'start_date': '',
            'end_date': str(education.get('graduation_year') or ''),
            'details': f"CGPA: {education['cgpa']}" if _nonempty(education.get('cgpa')) else '',
        })

    skills = profile.get('skills') or {}
    for group in SKILL_GROUPS:
        values = skills.get(group) or []
        if isinstance(values, list):
            for index, value in enumerate(values):
                if _nonempty(value):
                    document['skills'].append({'entry_id': f'profile-skill-{group}-{index}', 'source': 'profile',
                                               'name': str(value), 'group': group.replace('_', ' ').title()})

    for section in ('projects', 'experience', 'internships', 'certifications'):
        records = profile.get(section) or []
        if not isinstance(records, list):
            continue
        for index, record in enumerate(records):
            if not isinstance(record, dict):
                continue
            base = {'entry_id': f'profile-{section}-{index}', 'source': 'profile'}
            if section == 'projects':
                technologies = record.get('technologies') or []
                document[section].append(base | {
                    'title': str(record.get('project_name') or ''),
                    'description': str(record.get('description') or ''),
                    'technologies': ', '.join(str(item) for item in technologies if _nonempty(item))
                    if isinstance(technologies, list) else str(technologies), 'link': '',
                })
            elif section in {'experience', 'internships'}:
                technologies = record.get('technologies') or []
                description = ', '.join(str(item) for item in technologies if _nonempty(item)) \
                    if isinstance(technologies, list) else str(technologies)
                document[section].append(base | {
                    'organization': str(record.get('company') or ''), 'role': str(record.get('role') or ''),
                    'location': '', 'start_date': '', 'end_date': str(record.get('duration') or ''),
                    'description': description,
                })
            else:
                document[section].append(base | {
                    'name': str(record.get('name') or ''), 'issuer': str(record.get('issuer') or ''),
                    'date': str(record.get('year') or ''),
                })

    achievements = profile.get('achievements') or {}
    if isinstance(achievements, dict):
        for group, values in achievements.items():
            if isinstance(values, list):
                for index, value in enumerate(values):
                    if _nonempty(value):
                        document['achievements'].append({
                            'entry_id': f'profile-achievement-{group}-{index}', 'source': 'profile',
                            'title': str(value), 'description': group.replace('_', ' ').title(),
                        })
    return document


def _check_profile_sources(document, imported):
    if document.summary_source != 'student':
        raise ResumeBuilderInvalid('The summary must be entered by the student.')
    for field, source in document.personal_sources.items():
        if source == 'profile' and document.personal.model_dump()[field] != imported['personal'][field]:
            raise ResumeBuilderInvalid('Imported contact fields must match the current saved profile.')
    for section in ('education', 'skills', 'projects', 'experience', 'internships', 'certifications', 'achievements'):
        allowed = {item['entry_id']: item for item in imported[section]}
        for item in getattr(document, section):
            if item.source == 'profile':
                expected = allowed.get(item.entry_id)
                if expected is None or item.model_dump(mode='json') != expected:
                    raise ResumeBuilderInvalid('Imported entries must match the current saved profile.')


def _flatten(value):
    return ' '.join(str(value or '').split())


def _entry_lines(section, item):
    if section == 'education':
        title = ' · '.join(part for part in (item.degree, item.field) if part)
        meta = ' · '.join(part for part in (item.institution, item.location,
                                            ' – '.join(part for part in (item.start_date, item.end_date) if part)) if part)
        return [line for line in (title, meta, item.details) if _flatten(line)]
    if section == 'skills':
        return [f"{item.group}: {item.name}" if item.group else item.name]
    if section == 'projects':
        lines = [item.title]
        lines.extend([item.description, f'Technologies: {item.technologies}' if item.technologies else '', item.link])
        return [line for line in lines if _flatten(line)]
    if section in {'experience', 'internships'}:
        heading = ' · '.join(part for part in (item.role, item.organization) if part)
        dates = ' – '.join(part for part in (item.start_date, item.end_date) if part)
        meta = ' · '.join(part for part in (item.location, dates) if part)
        return [line for line in (heading, meta, item.description) if _flatten(line)]
    if section == 'certifications':
        return [' · '.join(part for part in (item.name, item.issuer, item.date) if part)]
    if section == 'achievements':
        return [line for line in (item.title, item.description) if _flatten(line)]
    return []


def resume_text_blocks(document):
    """Return ordered (kind, text) blocks; empty sections are not exported."""
    doc = ResumeDocument.model_validate(document)
    personal = doc.personal
    blocks = []
    if _flatten(personal.name):
        blocks.append(('name', personal.name))
    contacts = [getattr(personal, field) for field in ('email', 'phone', 'location', 'linkedin', 'github', 'portfolio')
                if _flatten(getattr(personal, field))]
    if contacts:
        blocks.append(('contact', '  |  '.join(contacts)))
    section_titles = {'summary': 'Professional Summary', 'education': 'Education', 'skills': 'Skills',
                      'projects': 'Projects', 'experience': 'Work Experience', 'internships': 'Internships',
                      'certifications': 'Certifications', 'achievements': 'Achievements'}
    for section in doc.section_order:
        if section not in doc.visible_sections:
            continue
        if section == 'summary':
            values = [doc.summary] if _flatten(doc.summary) else []
        else:
            values = [line for item in getattr(doc, section) for line in _entry_lines(section, item)
                      if _flatten(line)]
        if values:
            blocks.append(('section', section_titles[section]))
            blocks.extend(('body', value) for value in values)
    return doc, blocks


def _pdf_text(value):
    encoded = _flatten(value).encode('cp1252', errors='replace').decode('cp1252')
    return encoded.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')


_GLYPH_WIDTHS = dict(zip(
    ' !"#$%&\'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~',
    [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,
     556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,
     667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,
     722,667,611,722,667,944,667,667,611,333,278,333,584,556,278,556,556,
     500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,
     278,556,500,722,500,500,500,334,260,334,584],
))


def _measure(value, size):
    safe = _flatten(value).encode('cp1252', errors='replace').decode('cp1252')
    return sum(_GLYPH_WIDTHS.get(char, 1000) for char in safe) * size / 1000


def _wrap(value, max_width, size):
    lines, line = [], ''
    for word in _flatten(value).split(' '):
        if line and _measure(f'{line} {word}', size) <= max_width:
            line = f'{line} {word}'
            continue
        if line:
            lines.append(line)
            line = ''
        fragment = ''
        for char in word:
            if fragment and _measure(fragment + char, size) > max_width:
                lines.append(fragment)
                fragment = char
            else:
                fragment += char
        line = fragment
    if line:
        lines.append(line)
    return lines or ['']


def _description_bullets(text):
    if not _nonempty(text):
        return []
    lines = []
    for raw in str(text).splitlines():
        stripped = raw.strip()
        if not stripped:
            continue
        has_bullet = stripped[0] in ('-', '*', '•', '–', '—')
        cleaned = stripped.lstrip('-*•–— \t').strip()
        flat = _flatten(cleaned)
        if not flat:
            continue
        if not has_bullet and lines and lines[-1][-1] not in ('.', '!', '?', ':'):
            lines[-1] = f'{lines[-1]} {flat}'
        else:
            lines.append(flat)
    deduped, seen = [], set()
    for line in lines:
        key = line.casefold()
        if key not in seen:
            seen.add(key)
            deduped.append(line)
    return deduped


def _unique_comma_items(text):
    items, seen = [], set()
    for part in str(text or '').split(','):
        flat = _flatten(part)
        if not flat:
            continue
        key = flat.casefold()
        if key not in seen:
            seen.add(key)
            items.append(flat)
    return items


def _grouped_skill_lines(skills):
    groups = {}
    seen_per_group = {}
    for item in skills or ():
        name = _flatten(item.name)
        if not name:
            continue
        category = _flatten(item.group) or 'Skills'
        seen = seen_per_group.setdefault(category, set())
        key = name.casefold()
        if key not in seen:
            seen.add(key)
            groups.setdefault(category, []).append(name)
    return list(groups.items())


def make_resume_pdf(document):
    """Generate a real, selectable-text A4 PDF matching Classic and Modern templates."""
    doc, legacy_blocks = resume_text_blocks(document)
    modern = doc.template == 'modern'
    regular_font = 'F1'
    bold_font = 'F2'
    italic_font = 'F3'
    ink = ('0.07', '0.09', '0.15')
    muted = ('0.27', '0.32', '0.39')
    accent = ('0.12', '0.23', '0.37') if modern else ink
    rule_color = ('0.76', '0.80', '0.85') if modern else ('0.15', '0.18', '0.23')

    # A4 dimensions (595.28 x 841.89 pt) with 0.75 in (54 pt) margins
    page_w = 595.28
    page_h = 841.89
    margin_x = 54.0
    right_x = page_w - margin_x
    content_w = page_w - 2.0 * margin_x
    top_y = page_h - 52.0
    bottom_y = 52.0

    pages = []
    page_links = [[]]
    commands = []
    y = top_y

    def _add_uri_link(x1, y_base, width, height, uri):
        clean_uri = _flatten(uri)
        if not clean_uri:
            return
        if not (clean_uri.startswith('http://') or clean_uri.startswith('https://') or clean_uri.startswith('mailto:')):
            if '@' in clean_uri:
                clean_uri = f'mailto:{clean_uri}'
            elif '.' in clean_uri:
                clean_uri = f'https://{clean_uri}'
            else:
                return
        page_links[-1].append((x1, y_base - 2.0, min(right_x, x1 + width), y_base + height, clean_uri))

    def new_page(continuation=False):
        nonlocal commands, y
        if commands:
            pages.append('\n'.join(commands).encode('cp1252', errors='replace'))
            page_links.append([])
        commands = []
        y = top_y
        if continuation:
            label = doc.personal.name or 'Resume'
            page_num = len(pages) + 1
            header_right = f'Page {page_num}'
            commands.append(f'BT /{regular_font} 9 Tf 0.38 0.42 0.48 rg {margin_x:.2f} {y:.2f} Td ({_pdf_text(label)}) Tj ET')
            rw = _measure(header_right, 9)
            commands.append(f'BT /{regular_font} 9 Tf 0.38 0.42 0.48 rg {right_x - rw:.2f} {y:.2f} Td ({_pdf_text(header_right)}) Tj ET')
            y -= 24.0

    def text_line(value, font, size, color, x=margin_x, step=None, uri=None):
        nonlocal y
        if y < bottom_y:
            new_page(True)
        safe = _pdf_text(value)
        clamped_x = max(margin_x, min(right_x, float(x)))
        commands.append(f'BT /{font} {size} Tf {color[0]} {color[1]} {color[2]} rg '
                        f'{clamped_x:.2f} {y:.2f} Td ({safe}) Tj ET')
        if uri:
            _add_uri_link(clamped_x, y, _measure(value, size), size, uri)
        y -= step if step is not None else (14.0 if size >= 10 else 12.5)

    def row_line(left_text, right_text, left_font, size, color, right_font=None, step=13.5, right_uri=None):
        nonlocal y
        right_clean = _flatten(right_text)
        left_clean = _flatten(left_text)
        if not left_clean and not right_clean:
            return
        if y < bottom_y:
            new_page(True)
        r_font = right_font or regular_font
        r_width = _measure(right_clean, size) if right_clean else 0.0
        max_left = max(140.0, content_w - (r_width + 16.0 if right_clean else 0.0))
        left_lines = _wrap(left_clean, max_left, size) if left_clean else ['']
        for idx, line in enumerate(left_lines):
            if y < bottom_y:
                new_page(True)
            if line:
                commands.append(f'BT /{left_font} {size} Tf {color[0]} {color[1]} {color[2]} rg '
                                f'{margin_x:.2f} {y:.2f} Td ({_pdf_text(line)}) Tj ET')
            if idx == 0 and right_clean:
                rx = max(margin_x, right_x - r_width)
                commands.append(f'BT /{r_font} {size} Tf {muted[0]} {muted[1]} {muted[2]} rg '
                                f'{rx:.2f} {y:.2f} Td ({_pdf_text(right_clean)}) Tj ET')
                if right_uri:
                    _add_uri_link(rx, y, r_width, size, right_uri)
            y -= step

    def bullet_lines(bullets):
        nonlocal y
        for bullet in bullets:
            wrapped = _wrap(bullet, content_w - 22.0, 10)
            for idx, line in enumerate(wrapped):
                if y < bottom_y:
                    new_page(True)
                if idx == 0:
                    commands.append(f'BT /{regular_font} 10 Tf {ink[0]} {ink[1]} {ink[2]} rg '
                                    f'{margin_x + 6.0:.2f} {y:.2f} Td (\u2022) Tj ET')
                commands.append(f'BT /{regular_font} 10 Tf {ink[0]} {ink[1]} {ink[2]} rg '
                                f'{margin_x + 16.0:.2f} {y:.2f} Td ({_pdf_text(line)}) Tj ET')
                y -= 14.5
            y -= 2.5

    if not legacy_blocks:
        pages.append(b'')
    else:
        if modern:
            commands.append(f'0.12 0.23 0.37 RG 2 w {margin_x:.2f} {page_h - 26.0:.2f} m {right_x:.2f} {page_h - 26.0:.2f} l S 1 w')
        if _flatten(doc.personal.name):
            for line in _wrap(doc.personal.name, content_w, 21.0):
                x = margin_x if modern else max(margin_x, (page_w - _measure(line, 21.0)) / 2.0)
                text_line(line, bold_font, 21.0, accent if modern else ink, x=x, step=25.0)

        contact_items = []
        for field in ('location', 'phone', 'email', 'linkedin', 'github', 'portfolio'):
            val = _flatten(getattr(doc.personal, field))
            if val:
                is_link = field in {'email', 'linkedin', 'github', 'portfolio'}
                contact_items.append((val, val if is_link else None))
        if contact_items:
            sep_pad = 6.0
            sep_char = '|'
            sep_w = _measure(sep_char, 9.5) + sep_pad * 2.0
            contact_lines = [[]]
            cur_w = 0.0
            for text_val, uri_val in contact_items:
                item_w = _measure(text_val, 9.5)
                needed = item_w if not contact_lines[-1] else sep_w + item_w
                if contact_lines[-1] and cur_w + needed > content_w:
                    contact_lines.append([(text_val, uri_val)])
                    cur_w = item_w
                else:
                    contact_lines[-1].append((text_val, uri_val))
                    cur_w += needed
            for row_items in contact_lines:
                row_w = sum(_measure(t, 9.5) for t, _ in row_items) + max(0, len(row_items) - 1) * sep_w
                start_x = margin_x if modern else max(margin_x, (page_w - row_w) / 2.0)
                if y < bottom_y:
                    new_page(True)
                cx = start_x
                for idx, (t_val, u_val) in enumerate(row_items):
                    if idx > 0:
                        commands.append(f'BT /{regular_font} 9.5 Tf {muted[0]} {muted[1]} {muted[2]} rg '
                                        f'{cx + sep_pad:.2f} {y:.2f} Td ({sep_char}) Tj ET')
                        cx += sep_w
                    commands.append(f'BT /{regular_font} 9.5 Tf {muted[0]} {muted[1]} {muted[2]} rg '
                                    f'{cx:.2f} {y:.2f} Td ({_pdf_text(t_val)}) Tj ET')
                    tw = _measure(t_val, 9.5)
                    if u_val:
                        _add_uri_link(cx, y, tw, 9.5, u_val)
                    cx += tw
                y -= 14.0

        if _flatten(doc.personal.name) or contact_items:
            commands.append(f'{rule_color[0]} {rule_color[1]} {rule_color[2]} RG {margin_x:.2f} {y + 3.0:.2f} m {right_x:.2f} {y + 3.0:.2f} l S')
            y -= 10.0

        section_titles = {
            'summary': 'Professional Summary', 'education': 'Education', 'skills': 'Technical Skills',
            'projects': 'Projects', 'experience': 'Work Experience', 'internships': 'Internships',
            'certifications': 'Certifications', 'achievements': 'Achievements & Publications',
        }

        for section in doc.section_order:
            if section not in doc.visible_sections:
                continue
            entries = getattr(doc, section) if section != 'summary' else []
            has_content = bool(_flatten(doc.summary)) if section == 'summary' else any(
                any(_flatten(v) for k, v in item.model_dump().items() if k not in {'entry_id', 'source'})
                for item in entries
            )
            if not has_content:
                continue

            if y < bottom_y + 88.0:
                new_page(True)
            y -= 11.0
            heading = section_titles[section].upper()
            text_line(heading, bold_font, 11.5, accent, x=margin_x, step=15.0)
            commands.append(f'{rule_color[0]} {rule_color[1]} {rule_color[2]} RG {margin_x:.2f} {y + 9.0:.2f} m {right_x:.2f} {y + 9.0:.2f} l S')
            y -= 6.0

            if section == 'summary':
                for line in _wrap(doc.summary, content_w, 10.0):
                    text_line(line, regular_font, 10.0, ink, x=margin_x, step=14.5)
            elif section == 'skills':
                for category, items in _grouped_skill_lines(doc.skills):
                    prefix = f'{category}:'
                    full_line = f'{prefix} {", ".join(items)}'
                    for idx, line in enumerate(_wrap(full_line, content_w, 10.0)):
                        if idx == 0 and line.startswith(f'{prefix} '):
                            if y < bottom_y:
                                new_page(True)
                            commands.append(f'BT /{bold_font} 10 Tf {ink[0]} {ink[1]} {ink[2]} rg '
                                            f'{margin_x:.2f} {y:.2f} Td ({_pdf_text(prefix)} ) Tj ET')
                            rest = line[len(prefix) + 1:]
                            rx = min(right_x, margin_x + _measure(f'{prefix} ', 10.0) * 1.06 + 4.0)
                            commands.append(f'BT /{regular_font} 10 Tf {ink[0]} {ink[1]} {ink[2]} rg '
                                            f'{rx:.2f} {y:.2f} Td ({_pdf_text(rest)}) Tj ET')
                            y -= 14.5
                        else:
                            text_line(line, regular_font, 10.0, ink, x=margin_x, step=14.5)
                    y -= 3.5
            elif section == 'education':
                for item in entries:
                    if y < bottom_y + 48.0:
                        new_page(True)
                    dates = ' – '.join(p for p in (_flatten(item.start_date), _flatten(item.end_date)) if p)
                    degree_line = ' in '.join(p for p in (_flatten(item.degree), _flatten(item.field)) if p)
                    row_line(item.institution or degree_line, item.location, bold_font, 10.5, ink, step=14.5)
                    if (item.institution and degree_line) or dates:
                        row_line(degree_line if item.institution else '', dates, italic_font, 9.5, muted, step=13.5)
                    bullet_lines(_description_bullets(item.details))
                    y -= 6.0
            elif section in {'experience', 'internships'}:
                for item in entries:
                    if y < bottom_y + 52.0:
                        new_page(True)
                    dates = ' – '.join(p for p in (_flatten(item.start_date), _flatten(item.end_date)) if p)
                    row_line(item.role or item.organization, dates, bold_font, 10.5, ink, step=14.5)
                    if (item.role and item.organization) or _flatten(item.location):
                        row_line(item.organization if item.role else '', item.location, italic_font, 9.5, muted, step=13.5)
                    bullet_lines(_description_bullets(item.description))
                    y -= 7.0
            elif section == 'projects':
                for item in entries:
                    if y < bottom_y + 54.0:
                        new_page(True)
                    row_line(item.title, item.link, bold_font, 10.5, ink, step=14.5, right_uri=item.link)
                    tech_items = _unique_comma_items(item.technologies)
                    if tech_items:
                        for line in _wrap(f"Technologies: {', '.join(tech_items)}", content_w, 9.5):
                            text_line(line, italic_font, 9.5, muted, x=margin_x, step=13.5)
                    bullet_lines(_description_bullets(item.description))
                    y -= 7.0
            elif section == 'certifications':
                for item in entries:
                    if y < bottom_y + 24.0:
                        new_page(True)
                    title = f'{_flatten(item.name)} — {_flatten(item.issuer)}' if _flatten(item.issuer) else item.name
                    row_line(title, item.date, bold_font, 10.0, ink, step=14.0)
                    y -= 4.0
            elif section == 'achievements':
                for item in entries:
                    if y < bottom_y + 36.0:
                        new_page(True)
                    if _flatten(item.title):
                        text_line(item.title, bold_font, 10.0, ink, x=margin_x, step=14.0)
                    bullet_lines(_description_bullets(item.description))
                    y -= 5.0

    if commands or not pages:
        pages.append('\n'.join(commands).encode('cp1252', errors='replace'))

    objects = [
        b'<< /Type /Catalog /Pages 2 0 R >>',
        None,
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Oblique /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Times-Bold /Encoding /WinAnsiEncoding >>',
        b'<< /Type /Font /Subtype /Type1 /BaseFont /Times-Italic /Encoding /WinAnsiEncoding >>',
    ]
    page_ids = []
    for page_idx, stream in enumerate(pages):
        content_id = len(objects) + 1
        objects.append(b'<< /Length ' + str(len(stream)).encode('ascii') + b' >>\nstream\n' + stream + b'\nendstream')
        annot_ids = []
        links_for_page = page_links[page_idx] if page_idx < len(page_links) else []
        for x1, y1, x2, y2, uri in links_for_page:
            annot_id = len(objects) + 1
            annot_ids.append(annot_id)
            safe_uri = uri.replace('\\', '\\\\').replace('(', '\\(').replace(')', '\\)')
            objects.append(
                f'<< /Type /Annot /Subtype /Link /Rect [{x1:.2f} {y1:.2f} {x2:.2f} {y2:.2f}] '
                f'/Border [0 0 0] /A << /S /URI /URI ({safe_uri}) >> >>'.encode('latin-1', errors='replace')
            )
        page_id = len(objects) + 1
        page_ids.append(page_id)
        f1, f2, f3 = (3, 4, 5) if modern else (6, 7, 8)
        annots_entry = f" /Annots [{' '.join(f'{aid} 0 R' for aid in annot_ids)}]" if annot_ids else ''
        objects.append(f'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 {page_w:.2f} {page_h:.2f}] '
                       f'/Resources << /Font << /F1 {f1} 0 R /F2 {f2} 0 R /F3 {f3} 0 R >> >>'
                       f'{annots_entry} /Contents {content_id} 0 R >>'.encode('ascii'))
    kids = ' '.join(f'{page_id} 0 R' for page_id in page_ids)
    objects[1] = f'<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>'.encode('ascii')

    output = bytearray(b'%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')
    offsets = [0]
    for number, body in enumerate(objects, start=1):
        offsets.append(len(output))
        output.extend(f'{number} 0 obj\n'.encode('ascii'))
        output.extend(body)
        output.extend(b'\nendobj\n')
    xref_offset = len(output)
    output.extend(f'xref\n0 {len(objects) + 1}\n'.encode('ascii'))
    output.extend(b'0000000000 65535 f \n')
    for offset in offsets[1:]:
        output.extend(f'{offset:010d} 00000 n \n'.encode('ascii'))
    output.extend(f'trailer\n<< /Size {len(objects) + 1} /Root 1 0 R >>\n'
                  f'startxref\n{xref_offset}\n%%EOF\n'.encode('ascii'))
    return bytes(output)


class ResumeBuilderService:
    def __init__(self, profiles, store=None, clock=None):
        self.profiles = profiles
        self.store = store or ResumeBuilderStore()
        self.clock = clock or (lambda: datetime.now(timezone.utc))

    def _owned_profile(self, identity, profile_id):
        profile, _ = self.profiles.get(identity, profile_id)
        return profile

    def authorize_profile(self, identity, profile_id):
        self._owned_profile(identity, profile_id)

    def get_draft(self, identity, profile_id):
        self._owned_profile(identity, profile_id)
        row = self.store.get(identity, profile_id)
        if row is None:
            return {'draft': empty_document(), 'updated_at': None, 'has_saved_draft': False}
        try:
            document = ResumeDocument.model_validate_json(row['document_json']).model_dump(mode='json')
        except Exception:
            raise ResumeBuilderInvalid('Saved resume draft is unavailable. Contact support if the issue continues.') from None
        document['revision'] = row['revision']
        return {'draft': document, 'updated_at': row['updated_at'], 'has_saved_draft': True}

    def import_profile(self, identity, profile_id):
        profile = self._owned_profile(identity, profile_id)
        if profile.get('verified') is not True:
            raise ResumeBuilderConflict('Confirm this profile before importing its information.')
        return {'content': import_profile_document(profile), 'profile_revision': profile.get('revision')}

    def save(self, identity, profile_id, values):
        profile = self._owned_profile(identity, profile_id)
        document = ResumeDocument.model_validate(values)
        _check_profile_sources(document, import_profile_document(profile))
        encoded = json.dumps(document.model_dump(mode='json'), ensure_ascii=True, allow_nan=False,
                             separators=(',', ':'))
        if len(encoded.encode('utf-8')) > 1024 * 1024:
            raise ResumeBuilderInvalid('Resume draft is too large.')
        saved = self.store.save(identity, profile_id, document.revision, encoded, self.clock().isoformat())
        if saved is None:
            raise ResumeBuilderConflict('This resume changed in another session. Reload it before saving again.')
        result = ResumeDocument.model_validate_json(saved['document_json']).model_dump(mode='json')
        result['revision'] = saved['revision']
        return {'draft': result, 'updated_at': saved['updated_at'], 'has_saved_draft': True}

    def export_pdf(self, identity, profile_id):
        response = self.get_draft(identity, profile_id)
        if not response['has_saved_draft']:
            raise ResumeBuilderConflict('Save your resume before exporting the PDF.')
        _, blocks = resume_text_blocks(response['draft'])
        if not blocks:
            raise ResumeBuilderConflict('Add at least one resume section before exporting the PDF.')
        return make_resume_pdf(response['draft'])
