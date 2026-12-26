import type { ReactNode } from "react";
import { cv } from "../../content/cv";
import { usePageInk } from "../theme/ink";

/** The CV: black on paper, no ink and no slant. It prints without the bar and the footer. */

const Section = ({ label, children }: { label: string; children: ReactNode }) => (
  <section aria-labelledby={`cv-${label.toLowerCase()}`}>
    <h2 id={`cv-${label.toLowerCase()}`}>{label}</h2>
    <div>{children}</div>
  </section>
);

const Item = ({ title, when, children }: { title: string; when: string; children?: ReactNode }) => (
  <article className="item">
    <h3>{title}</h3>
    <p className="when">{when}</p>
    {children}
  </article>
);

const CV = () => {
  usePageInk("paper");
  const { contact, summary, experience, education, projects, languages, skills } = cv;

  return (
    <div className="cv">
      <h1>Curriculum Vitae</h1>
      <p className="headline">
        {contact.name}. {contact.headline}
      </p>
      <div className="contact">
        <span>{contact.location}</span>
        <a href={`mailto:${contact.email}`}>{contact.email}</a>
        <a href={`https://${contact.website}`} target="_blank" rel="noopener noreferrer">
          {contact.website}
        </a>
        <a href={`https://${contact.github}`} target="_blank" rel="noopener noreferrer">
          {contact.github}
        </a>
        <a href={cv.pdf} download="CV_NCA.pdf" className="btn">
          Download PDF
        </a>
      </div>

      <Section label="About">
        <p>{summary}</p>
      </Section>

      <Section label="Projects">
        {projects.map((project) => (
          <Item key={project.title} title={project.title} when={project.tech}>
            <p>{project.description}</p>
          </Item>
        ))}
      </Section>

      <Section label="Skills">
        <dl>
          {Object.entries(skills).map(([category, items]) => (
            <div key={category}>
              <dt>{category}</dt>
              <dd>{items.join(", ")}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section label="Experience">
        {experience.map((job) => (
          <Item key={job.role} title={job.role} when={`${job.period}, ${job.place}`}>
            {job.points.map((point) => (
              <p key={point}>{point}</p>
            ))}
          </Item>
        ))}
      </Section>

      <Section label="Languages">
        <dl>
          {languages.map((lang) => (
            <div key={lang.name}>
              <dt>{lang.name}</dt>
              <dd>{lang.proficiency}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section label="Education">
        {education.map((edu) => (
          <Item key={edu.degree} title={edu.degree} when={`${edu.period}, ${edu.institution}`}>
            {edu.description && <p>{edu.description}</p>}
          </Item>
        ))}
      </Section>
    </div>
  );
};

export default CV;
