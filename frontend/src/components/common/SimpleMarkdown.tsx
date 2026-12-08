import React from 'react'

interface SimpleMarkdownProps {
  content: string
  className?: string
}

/**
 * Component hiển thị Markdown chuẩn typography của Rooted Together.
 * Hỗ trợ tiêu đề (#, ##, ###), trích dẫn (>), gạch đầu dòng (- / *), danh sách số (1.),
 * chữ in đậm (**...**), chữ in nghiêng (*...*), đường kẻ ngang (---) và email/link.
 */
export function SimpleMarkdown({ content, className = '' }: SimpleMarkdownProps) {
  if (!content) return null

  // Tách văn bản thành các block ngăn cách bởi 1 hoặc nhiều dòng trống
  const rawBlocks = content.split(/\n\s*\n/)

  const renderInline = (text: string): React.ReactNode => {
    // Tách và parse **bold**, *italic*, [link](url)
    const parts: React.ReactNode[] = []
    let cursor = 0
    // Regex matches: **bold**, *italic*, [text](url), `code`
    const regex = /(\*\*[^*]+\*\*|\*[^*]+\*|\[[^\]]+\]\([^)]+\)|`[^`]+`)/g
    let match: RegExpExecArray | null

    while ((match = regex.exec(text)) !== null) {
      if (match.index > cursor) {
        parts.push(text.substring(cursor, match.index))
      }

      const matchStr = match[0]
      if (matchStr.startsWith('**') && matchStr.endsWith('**')) {
        parts.push(
          <strong key={match.index} className="font-semibold text-[#171D18] dark:text-[#ECF2EA]">
            {matchStr.slice(2, -2)}
          </strong>
        )
      } else if (matchStr.startsWith('*') && matchStr.endsWith('*')) {
        parts.push(
          <em key={match.index} className="italic text-[#57423B] dark:text-[#C5D0C7]">
            {matchStr.slice(1, -1)}
          </em>
        )
      } else if (matchStr.startsWith('`') && matchStr.endsWith('`')) {
        parts.push(
          <code key={match.index} className="px-1.5 py-0.5 rounded bg-[#EFF5ED] dark:bg-[#1B241D] text-[#224F39] dark:text-[#BCEECF] text-[13px] font-mono">
            {matchStr.slice(1, -1)}
          </code>
        )
      } else if (matchStr.startsWith('[') && matchStr.includes('](')) {
        const title = matchStr.substring(1, matchStr.indexOf(']('))
        const url = matchStr.substring(matchStr.indexOf('](') + 2, matchStr.length - 1)
        parts.push(
          <a
            key={match.index}
            href={url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#9F3C16] hover:underline font-medium dark:text-[#FFB59C]"
          >
            {title}
          </a>
        )
      }

      cursor = regex.lastIndex
    }

    if (cursor < text.length) {
      parts.push(text.substring(cursor))
    }

    return parts.length > 0 ? parts : text
  }

  return (
    <div className={`space-y-4 font-sans text-sm sm:text-base leading-relaxed text-[#57423B] dark:text-[#C5D0C7] ${className}`}>
      {rawBlocks.map((block, blockIdx) => {
        const trimmed = block.trim()
        if (!trimmed) return null

        // 1. Horizontal Rule (---)
        if (/^---+$/.test(trimmed)) {
          return <hr key={blockIdx} className="my-6 border-[#DEC0B7] dark:border-[#2C362F]" />
        }

        // 2. Heading 1 (# ...)
        if (trimmed.startsWith('# ')) {
          return (
            <h1 key={blockIdx} className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-[#171D18] dark:text-[#ECF2EA] pt-2">
              {renderInline(trimmed.replace(/^#\s+/, ''))}
            </h1>
          )
        }

        // 3. Heading 2 (## ...)
        if (trimmed.startsWith('## ')) {
          return (
            <h2 key={blockIdx} className="font-serif text-xl sm:text-2xl font-bold tracking-tight text-[#224F39] dark:text-[#BCEECF] pt-3 pb-1 border-b border-[#DEC0B7]/40 dark:border-[#2C362F]/60">
              {renderInline(trimmed.replace(/^##\s+/, ''))}
            </h2>
          )
        }

        // 4. Heading 3 (### ...)
        if (trimmed.startsWith('### ')) {
          return (
            <h3 key={blockIdx} className="font-serif text-base sm:text-lg font-bold tracking-tight text-[#224F39] dark:text-[#BCEECF] pt-2">
              {renderInline(trimmed.replace(/^###\s+/, ''))}
            </h3>
          )
        }

        // 5. Blockquote (> ...)
        if (trimmed.startsWith('>')) {
          const quoteLines = trimmed
            .split('\n')
            .map((line) => line.replace(/^>\s?/, ''))
            .join(' ')
          return (
            <blockquote
              key={blockIdx}
              className="border-l-4 border-[#3A674F] bg-[#EFF5ED] dark:bg-[#151D16] p-4 sm:p-5 rounded-r-2xl text-sm sm:text-base text-[#171D18] dark:text-[#ECF2EA] shadow-2xs my-4"
            >
              {renderInline(quoteLines)}
            </blockquote>
          )
        }

        // 6. Unordered List (- ... or * ...)
        const lines = trimmed.split('\n')
        const isUnorderedList = lines.every((line) => /^\s*[-*]\s+/.test(line))
        if (isUnorderedList) {
          return (
            <ul key={blockIdx} className="space-y-2.5 my-3 pl-2 sm:pl-3">
              {lines.map((line, lineIdx) => {
                const itemText = line.replace(/^\s*[-*]\s+/, '')
                return (
                  <li key={lineIdx} className="flex items-start gap-2.5 text-sm sm:text-base leading-relaxed">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#3A674F] dark:bg-[#BCEECF]" aria-hidden="true" />
                    <span className="flex-1">{renderInline(itemText)}</span>
                  </li>
                )
              })}
            </ul>
          )
        }

        // 7. Ordered List (1. ... 2. ...)
        const isOrderedList = lines.every((line) => /^\s*\d+\.\s+/.test(line))
        if (isOrderedList) {
          return (
            <ol key={blockIdx} className="space-y-2.5 my-3 pl-2 sm:pl-3">
              {lines.map((line, lineIdx) => {
                const match = /^\s*(\d+)\.\s+(.*)$/.exec(line)
                const num = match ? match[1] : `${lineIdx + 1}`
                const itemText = match ? match[2] : line
                return (
                  <li key={lineIdx} className="flex items-start gap-3 text-sm sm:text-base leading-relaxed">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#BCEECF]/60 text-xs font-bold text-[#224F39] dark:bg-[#224F39]/60 dark:text-[#BCEECF]">
                      {num}
                    </span>
                    <span className="flex-1">{renderInline(itemText)}</span>
                  </li>
                )
              })}
            </ol>
          )
        }

        // 8. Regular Paragraph
        return (
          <p key={blockIdx} className="whitespace-pre-line leading-relaxed">
            {renderInline(trimmed)}
          </p>
        )
      })}
    </div>
  )
}
