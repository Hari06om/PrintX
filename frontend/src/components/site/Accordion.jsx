import { Plus } from 'lucide-react';

/** items: [question, answer] pairs. One answer is open at a time. */
export function Accordion({ name, items }) {
  return (
    <div className="grid gap-2.5">
      {items.map(([question, answer]) => (
        <details key={question} name={name} className="group rounded-[10px] bg-surface">
          <summary className="flex min-h-16 cursor-pointer list-none items-center gap-5 rounded-[10px] px-5 py-4 font-medium text-ink">
            <Plus
              className="size-5 shrink-0 text-muted transition-transform group-open:rotate-45"
              aria-hidden="true"
            />
            {question}
          </summary>
          <p className="pr-5 pb-5 pl-15 text-muted">{answer}</p>
        </details>
      ))}
    </div>
  );
}
