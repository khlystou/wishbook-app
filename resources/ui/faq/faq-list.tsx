"use client";

import { useState, type ReactNode } from "react";

export default function FaqList({ items }: { items: [string, ReactNode][] }) {
  const [open, setOpen] = useState<number | null>(0);
  return items.map(([question, answer], index) => {
    const expanded = index === open;
    return <section key={question} className="faq-item">
      <h2 className="faq-heading"><button type="button" aria-expanded={expanded} aria-controls={`answer-${index}`}
        onClick={() => setOpen(expanded ? null : index)}>
        {question}<span aria-hidden="true">+</span>
      </button></h2>
      <div id={`answer-${index}`} className="faq-answer" aria-hidden={!expanded}>
        <div><p>{answer}</p></div>
      </div>
    </section>;
  });
}
