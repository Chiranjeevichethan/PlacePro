import io
from types import SimpleNamespace
import docx
from pypdf import PdfReader, PdfWriter
from pypdf.generic import ArrayObject, DictionaryObject, NameObject, NumberObject, TextStringObject

from backend.app.services.resume_builder_service import (
    _description_bullets,
    _grouped_skill_lines,
    make_resume_pdf,
)
from backend.app.services.resume_parser import (
    extract_links,
    extract_text,
    parse_resume,
)


def _make_pdf_with_links(lines, uris):
    ops = ["BT", "/F1 11 Tf", "50 740 Td"]
    for line in lines:
        safe = line.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
        ops.append(f"({safe}) Tj")
        ops.append("0 -15 Td")
    ops.append("ET")
    stream = "\n".join(ops).encode("latin-1")
    objs = [
        b"1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n",
        b"2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n",
        b"3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>endobj\n",
        b"4 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\n",
        b"5 0 obj<< /Length " + str(len(stream)).encode() + b" >>\nstream\n" + stream + b"\nendstream\nendobj\n",
    ]
    pdf = b"%PDF-1.4\n"
    offs = []
    for o in objs:
        offs.append(len(pdf))
        pdf += o
    xref = len(pdf)
    pdf += b"xref\n0 6\n0000000000 65535 f \n"
    pdf += b"".join(f"{o:010d} 00000 n \n".encode() for o in offs)
    pdf += f"trailer<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n".encode()

    reader = PdfReader(io.BytesIO(pdf))
    writer = PdfWriter()
    page = writer.add_page(reader.pages[0])
    annots = ArrayObject()
    for idx, uri in enumerate(uris):
        annot = DictionaryObject({
            NameObject("/Type"): NameObject("/Annot"),
            NameObject("/Subtype"): NameObject("/Link"),
            NameObject("/Rect"): ArrayObject([NumberObject(50), NumberObject(700 - idx * 20), NumberObject(200), NumberObject(715 - idx * 20)]),
            NameObject("/A"): DictionaryObject({
                NameObject("/S"): NameObject("/URI"),
                NameObject("/URI"): TextStringObject(uri),
            }),
        })
        annots.append(annot)
    page[NameObject("/Annots")] = annots
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def test_extract_links_preserves_portfolio_alongside_linkedin_and_github():
    text = "Contact: alex@example.com | https://linkedin.com/in/alex-dev | https://github.com/alex-dev | https://alex.dev"
    linkedin, github, portfolio = extract_links(text)
    assert linkedin == "https://linkedin.com/in/alex-dev"
    assert github == "https://github.com/alex-dev"
    assert portfolio == "https://alex.dev"


def test_pdf_hyperlink_annotations_extracted_when_not_in_visible_text():
    pdf_bytes = _make_pdf_with_links(
        [
            "Synthetic Candidate",
            "candidate@example.com | LinkedIn | GitHub | Portfolio",
            "EDUCATION",
            "B.E. Computer Science, Demo Institute, 2026, CGPA: 8.5",
        ],
        [
            "https://www.linkedin.com/in/synthetic-candidate",
            "https://github.com/synthetic-candidate",
            "https://synthetic-candidate.dev",
        ],
    )
    extracted = extract_text(pdf_bytes, "pdf")
    profile, _, _ = parse_resume(extracted["raw_text"], extra_urls=extracted.get("links"))
    assert profile["linkedin"] == "https://www.linkedin.com/in/synthetic-candidate"
    assert profile["github"] == "https://github.com/synthetic-candidate"
    assert profile["portfolio"] == "https://synthetic-candidate.dev"


def test_docx_hyperlink_relationships_and_sections_extracted():
    doc = docx.Document()
    p = doc.add_paragraph("Synthetic DOCX Student | student@example.com")
    # Inject external hyperlink relationships directly onto document part
    part = doc.part
    part.relate_to("https://linkedin.com/in/docx-student", docx.opc.constants.RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    part.relate_to("https://github.com/docx-student", docx.opc.constants.RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    part.relate_to("https://docx-student.portfolio.dev", docx.opc.constants.RELATIONSHIP_TYPE.HYPERLINK, is_external=True)
    doc.add_paragraph("EXPERIENCE")
    doc.add_paragraph("Full Stack Developer")
    doc.add_paragraph("CloudWave Labs · Jan 2025 – Apr 2025")
    doc.add_paragraph("• Built REST APIs with FastAPI and React")
    doc.add_paragraph("PROJECTS")
    doc.add_paragraph("Smart Portal — Built an end-to-end analytics")
    doc.add_paragraph("engine using React and FastAPI.")
    doc.add_paragraph("Technologies: Python, React, FastAPI, React")
    doc.add_paragraph("CERTIFICATIONS")
    doc.add_paragraph("AWS Certified Cloud Practitioner — Amazon, 2025")
    doc.add_paragraph("HACKATHONS")
    doc.add_paragraph("Winner at Smart India Hackathon 2025")
    buf = io.BytesIO()
    doc.save(buf)

    extracted = extract_text(buf.getvalue(), "docx")
    profile, _, _ = parse_resume(extracted["raw_text"], extra_urls=extracted.get("links"))
    assert profile["linkedin"] == "https://linkedin.com/in/docx-student"
    assert profile["github"] == "https://github.com/docx-student"
    assert profile["portfolio"] == "https://docx-student.portfolio.dev"
    assert len(profile["experience"]) == 1
    assert profile["experience"][0]["role"] == "Full Stack Developer"
    assert profile["experience"][0]["company"] == "CloudWave Labs"
    assert len(profile["projects"]) == 1
    assert "Built an end-to-end analytics engine using React and FastAPI." in profile["projects"][0]["description"]
    assert len(profile["certifications"]) == 1
    assert profile["certifications"][0]["name"] == "AWS Certified Cloud Practitioner"
    assert "Winner at Smart India Hackathon 2025" in profile["achievements"]["hackathons"]


def test_resume_builder_normalizes_wrapped_bullets_and_deduplicates_skills_and_pdf():
    bullets = _description_bullets(
        "- Built an analytics engine using React and\nFastAPI for placement tracking.\n- Built an analytics engine using React and FastAPI for placement tracking."
    )
    assert bullets == ["Built an analytics engine using React and FastAPI for placement tracking."]

    grouped = _grouped_skill_lines([
        SimpleNamespace(entry_id="1", name="Python", group="Languages"),
        SimpleNamespace(entry_id="2", name="python", group="Languages"),
        SimpleNamespace(entry_id="3", name="SQL", group="Languages"),
    ])
    assert grouped == [("Languages", ["Python", "SQL"])]

    for template in ("classic", "modern"):
        pdf_bytes = make_resume_pdf({
            "revision": 1,
            "template": template,
            "section_order": ["summary", "education", "skills", "projects", "experience", "internships", "certifications", "achievements"],
            "visible_sections": ["summary", "education", "skills", "projects", "experience", "internships", "certifications", "achievements"],
            "personal": {"name": "QA Student", "email": "qa@example.com", "phone": "", "location": "", "linkedin": "", "github": "", "portfolio": ""},
            "personal_sources": {},
            "summary": "Backend engineer.",
            "summary_source": "student",
            "education": [],
            "skills": [{"entry_id": "s1", "source": "student", "name": "Python", "group": "Languages"}],
            "projects": [{"entry_id": "p1", "source": "student", "title": "Portal", "description": "Built API\nwith FastAPI.", "technologies": "Python, FastAPI, Python", "link": ""}],
            "experience": [],
            "internships": [],
            "certifications": [],
            "achievements": [],
        })
        assert pdf_bytes.startswith(b"%PDF-")
        reader = PdfReader(io.BytesIO(pdf_bytes))
        assert len(reader.pages) == 1
        text = reader.pages[0].extract_text()
        assert "QA Student" in text
        assert "Built API with FastAPI." in text
