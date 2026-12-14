import unittest
from io import BytesIO

from fastapi.testclient import TestClient
from pypdf import PdfWriter

from main import RoadmapRequest, RoadmapSkill, TaxonomySkill, _find_skills, _roadmap_for, app


class ServiceTests(unittest.TestCase):
    def setUp(self):
        self.client = TestClient(app)

    def test_health_endpoint(self):
        response = self.client.get("/health")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json(), {"status": "ok"})

    def test_resume_rejects_non_pdf_uploads(self):
        response = self.client.post(
            "/resume/analyze",
            files={"resume": ("resume.txt", b"not a pdf", "text/plain")},
            data={"taxonomy": "[]"},
        )
        self.assertEqual(response.status_code, 415)

    def test_resume_rejects_pdf_without_extractable_text(self):
        writer = PdfWriter()
        writer.add_blank_page(width=72, height=72)
        pdf = BytesIO()
        writer.write(pdf)

        response = self.client.post(
            "/resume/analyze",
            files={"resume": ("resume.pdf", pdf.getvalue(), "application/pdf")},
            data={"taxonomy": "[]"},
        )
        self.assertEqual(response.status_code, 422)

    def test_resume_skill_matching_is_canonical_and_local(self):
        skills = _find_skills(
            "I have experience with React applications and advanced Docker projects.",
            [
                TaxonomySkill(name="React", aliases=["react.js"]),
                TaxonomySkill(name="Docker", aliases=["docker"]),
                TaxonomySkill(name="JavaScript", aliases=["js"]),
            ],
        )
        self.assertEqual([skill.name for skill in skills], ["React", "Docker"])
        self.assertEqual(skills[1].claimedLevel, 0.85)

    def test_roadmap_is_deterministic_and_has_requested_duration(self):
        request = RoadmapRequest(
            role="BACKEND_DEVELOPER",
            weeks=4,
            skills=[
                RoadmapSkill(name="Docker", gap=0.5, priorityScore=2),
                RoadmapSkill(name="SQL", gap=0.4, priorityScore=1),
            ],
        )

        roadmap = _roadmap_for(request)

        self.assertEqual([step.week for step in roadmap.steps], [1, 2, 3, 4])
        self.assertEqual(roadmap.steps[0].title, "Learn Docker")
        self.assertEqual(roadmap, _roadmap_for(request))


if __name__ == "__main__":
    unittest.main()
