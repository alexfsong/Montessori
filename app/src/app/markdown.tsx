import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

/** The tutor's words. HTML in them stays text and images are dropped, so a reply can't load anything. */
export function Markdown({ text }: { text: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        // singleTilde: "~5 minutes to ~10" is not struck through
        remarkPlugins={[[remarkGfm, { singleTilde: false }]]}
        disallowedElements={["img"]}
        components={{
          a: ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>,
          table: ({ children }) => <div className="scroll"><table>{children}</table></div>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
