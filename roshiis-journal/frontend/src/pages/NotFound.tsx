import { Link } from "react-router-dom";
import { JournalShell } from "@/components/JournalShell";
export default function NotFound() { return <JournalShell><main className="not-found"><span className="brand-seal">R</span><span className="kicker">404 · Missing page</span><h1>The page wandered off.</h1><p>Perhaps it found a better question. The journal is still here.</p><Link to="/" className="button button-dark">Return to the journal</Link></main></JournalShell>; }
