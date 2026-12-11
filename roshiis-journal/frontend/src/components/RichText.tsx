import { Fragment, type ReactElement } from "react";
import { isSafeUrl } from "@/lib/journal-core";

function inline(text: string) {
  return text.split(/(\*\*.*?\*\*|\*.*?\*|\[.*?\]\(.*?\))/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    const link = part.match(/^\[(.*?)\]\((.*?)\)$/); if (link) return isSafeUrl(link[2]) ? <a key={index} href={link[2]} target="_blank" rel="noreferrer">{link[1]}</a> : <Fragment key={index}>{link[1]}</Fragment>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

export function RichText({ content, className = "" }: { content: string; className?: string }) {
  const lines = content.split("\n"); const output: ReactElement[] = []; let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) { i += 1; continue; }
    if (line.startsWith("### ")) { output.push(<h3 id={line.slice(4).toLowerCase().replace(/[^a-z0-9]+/g, "-")} key={i}>{inline(line.slice(4))}</h3>); i += 1; continue; }
    if (line.startsWith("## ")) { output.push(<h2 id={line.slice(3).toLowerCase().replace(/[^a-z0-9]+/g, "-")} key={i}>{inline(line.slice(3))}</h2>); i += 1; continue; }
    if (line.startsWith("> ")) { output.push(<blockquote key={i}>{inline(line.slice(2))}</blockquote>); i += 1; continue; }
    if (line === "---") { output.push(<hr key={i} />); i += 1; continue; }
    if (/^[-*] /.test(line)) { const items: string[] = []; while (i < lines.length && /^[-*] /.test(lines[i])) { items.push(lines[i].slice(2)); i += 1; } output.push(<ul key={i}>{items.map((item, index) => <li key={index}>{inline(item)}</li>)}</ul>); continue; }
    if (/^\d+\. /.test(line)) { const items: string[] = []; while (i < lines.length && /^\d+\. /.test(lines[i])) { items.push(lines[i].replace(/^\d+\. /, "")); i += 1; } output.push(<ol key={i}>{items.map((item, index) => <li key={index}>{inline(item)}</li>)}</ol>); continue; }
    const paragraph: string[] = [line]; i += 1; while (i < lines.length && lines[i].trim() && !/^(##|###|> |[-*] |\d+\. |---)/.test(lines[i])) { paragraph.push(lines[i]); i += 1; } output.push(<p key={i}>{inline(paragraph.join(" "))}</p>);
  }
  return <div className={`rich-text ${className}`}>{output}</div>;
}
