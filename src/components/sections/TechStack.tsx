import { skillGroups as groups } from "@/data/technologies";
import { connections } from "@/data/connections";

const practice = [
  `${connections[0].description} ${connections[1].description}`,
  connections[2].description,
  connections[3].description,
];

export function TechStack() {
  return (
    <section id="tecnologias" className="section skills-section">
      <div className="container-shell">
        <div className="section-heading">
          <p className="eyebrow">05 / Repertório técnico</p>
          <h2>
            Diferentes ferramentas.
            <br />
            Uma forma de pensar<span className="accent">.</span>
          </h2>
          <p>
            Competências que desenvolvo na operação, nos estudos e nos projetos.
            Aprendizado contínuo, aplicado a problemas concretos.
          </p>
        </div>
      </div>
      <div className="skills-marquee" aria-hidden="true">
        {[0, 1].map((copy) => (
          <div className="marquee-track" key={copy}>
            {groups.flatMap((group) => group.skills).map((skill) => (
              <span key={skill}>{skill}</span>
            ))}
          </div>
        ))}
      </div>
      <div className="container-shell">
        <div className="skills-grid">
          {groups.map(({ icon: Icon, ...group }, index) => (
            <article className="skill-row" key={group.title}>
              <span className="rack-leds" aria-hidden="true">
                {[0, 1, 2, 3].map((led) => (
                  <i
                    key={led}
                    style={{ "--led": (index * 4 + led) % 7 } as React.CSSProperties}
                  />
                ))}
              </span>
              <span className="skill-number">0{index + 1}</span>
              <Icon className="skill-icon" size={23} />
              <div>
                <h3>{group.title}</h3>
                <p>{practice[index] || group.description}</p>
                <ul className="plain-tags">
                  {group.skills.map((skill) => (
                    <li key={skill}>{skill}</li>
                  ))}
                </ul>
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
