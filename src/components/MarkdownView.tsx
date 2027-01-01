import React from 'react';
import {Badge} from '@astryxdesign/core/Badge';
import {Divider} from '@astryxdesign/core/Divider';
import {Heading} from '@astryxdesign/core/Heading';
import {HStack} from '@astryxdesign/core/HStack';
import {Text} from '@astryxdesign/core/Text';
import {VStack} from '@astryxdesign/core/VStack';

function renderInline(text: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  const tokenRegex = /(\*\*[^*]+\*\*|\x60[^\x60]+\x60|\*[^*\n]+\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      parts.push(<strong key={key++}>{token.slice(2, -2)}</strong>);
    } else if (token.startsWith('\x60') && token.endsWith('\x60')) {
      parts.push(<code key={key++}>{token.slice(1, -1)}</code>);
    } else if (token.startsWith('*') && token.endsWith('*')) {
      parts.push(<em key={key++}>{token.slice(1, -1)}</em>);
    }
    lastIndex = match.index + token.length;
  }
  if (lastIndex < text.length) parts.push(text.slice(lastIndex));
  return parts;
}

export function MarkdownView({markdown}: {markdown: string}) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i++;
      continue;
    }
    if (/^[-*_]{3,}$/.test(trimmed)) {
      nodes.push(<Divider key={`hr-${i}`} />);
      i++;
      continue;
    }
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tLines.push(lines[i].trim());
        i++;
      }
      if (tLines.length >= 2) {
        const parseRow = (r: string) =>
          r
            .slice(1, -1)
            .split('|')
            .map((c) => c.trim());
        const headers = parseRow(tLines[0]);
        const bodyRows = tLines
          .slice(1)
          .filter((r) => !parseRow(r).every((c) => /^:?-{2,}:?$/.test(c)));
        nodes.push(
          <div key={`tbl-${i}`} className="os-table-scroll">
            <table className="os-raw-table">
              <thead>
                <tr>
                  {headers.map((h, hi) => (
                    <th key={hi}>{renderInline(h)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {bodyRows.map((r, ri) => (
                  <tr key={ri}>
                    {parseRow(r).map((cell, ci) => (
                      <td key={ci}>{renderInline(cell)}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>,
        );
        continue;
      }
    }
    if (trimmed.startsWith('>')) {
      const qLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        qLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      nodes.push(
        <div key={`q-${i}`} className="os-chat-bubble-interviewer">
          {qLines.map((ql, qi) => (
            <Text key={qi} type="body" size="sm">
              {renderInline(ql)}
            </Text>
          ))}
        </div>,
      );
      continue;
    }
    if (/^#{1,2}\s+/.test(trimmed)) {
      nodes.push(
        <Heading key={`h3-${i}`} level={3}>
          {renderInline(trimmed.replace(/^#{1,2}\s+/, ''))}
        </Heading>,
      );
      i++;
      continue;
    }
    if (/^###\s+/.test(trimmed)) {
      nodes.push(
        <Heading key={`h4-${i}`} level={4}>
          {renderInline(trimmed.replace(/^###\s+/, ''))}
        </Heading>,
      );
      i++;
      continue;
    }
    const bm = line.match(/^(\s*)[-*•]\s+(.+)$/);
    if (bm) {
      const sub = bm[1].length >= 2;
      nodes.push(
        <HStack key={`li-${i}`} gap={1.5} paddingInlineStart={sub ? 4 : 1}>
          <Text type="body" size="sm" weight="bold">
            {sub ? '◦' : '•'}
          </Text>
          <Text type="body" size="sm">
            {renderInline(bm[2])}
          </Text>
        </HStack>,
      );
      i++;
      continue;
    }
    const nm = line.match(/^(\s*)(\d+)\.\s+(.+)$/);
    if (nm) {
      nodes.push(
        <HStack key={`num-${i}`} gap={2} vAlign="start">
          <Badge label={nm[2]} variant="info" />
          <Text type="body" size="sm">
            {renderInline(nm[3])}
          </Text>
        </HStack>,
      );
      i++;
      continue;
    }
    nodes.push(
      <Text key={`p-${i}`} type="body" size="sm">
        {renderInline(trimmed)}
      </Text>,
    );
    i++;
  }

  return (
    <div className="os-md-editorial">
      <VStack gap={3}>{nodes}</VStack>
    </div>
  );
}
