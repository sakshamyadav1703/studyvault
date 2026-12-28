import { Link } from "react-router-dom";

const features = [
  ["🔒", "Keep it yours, or share", "Everything is private until you choose to make it public."],
  ["✨", "Find it by meaning", "Search by title, or let AI search find related notes."],
  ["⚡", "Built for exam week", "Preview PDFs and images without leaving the page."],
];

export default function Landing() {
  return (
    <div className="landing">
      <section className="hero">
        <div>
          <span className="tag">Your notes, in one place</span>
          <h1>A little more <em>room to learn.</em></h1>
          <p>Class notes, useful links and study files, neatly together, easy to find and yours to share.</p>
          <Link to="/signup" className="pill">Create your free space →</Link>
          <Link to="/search" className="pill ghost">Explore public notes</Link>
        </div>
        <div className="mock" aria-hidden="true">
          <b>My study space</b>
          <div>📁 Data Structures</div>
          <div>📝 Operating Systems notes</div>
          <div>🔗 DBMS reference link</div>
        </div>
      </section>
      <section className="features">
        {features.map(([icon, title, text]) => (
          <article key={title}>
            <span>{icon}</span>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
    </div>
  );
}
