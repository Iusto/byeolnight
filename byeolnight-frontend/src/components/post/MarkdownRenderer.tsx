import { useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import rehypeRaw from 'rehype-raw';
import rehypeSanitize from 'rehype-sanitize';
import remarkGfm from 'remark-gfm';
import YouTubeEmbed from './YouTubeEmbed';
import { getImageDimensions } from '../../utils/imageUtils';

interface MarkdownRendererProps {
  content: string;
  className?: string;
  style?: React.CSSProperties;
}

const YOUTUBE_REGEX = /(?:https?:\/\/)?(?:www\.)?(?:youtube\.com\/watch\?v=|youtu\.be\/)([^\s&]+)/;

export default function MarkdownRenderer({ 
  content, 
  className = '', 
  style
}: MarkdownRendererProps) {
  
  // 메모이제이션된 HTML 엔티티 디코딩
  const decodedContent = useMemo(() => {
    if (!content) return '';
    
    // HTML 엔티티만 디코딩 (마크다운 문법 유지)
    const textarea = document.createElement('textarea');
    textarea.innerHTML = content;
    return textarea.value;
  }, [content]);
  
  if (!decodedContent) return null;
  
  return (
    <div
      className={`post-content ${className}`}
      style={{
        whiteSpace: 'pre-wrap',
        wordWrap: 'break-word',
        lineHeight: '1.7',
        ...style
      }}
    >
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      rehypePlugins={[
        rehypeRaw,
        [rehypeSanitize, {
          tagNames: [
            'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'strong', 'em', 'u', 's', 'del',
            'blockquote', 'pre', 'code', 'ul', 'ol', 'li', 'br', 'hr', 'a', 'img', 'input',
            'table', 'thead', 'tbody', 'tr', 'th', 'td'
          ],
          attributes: {
            'a': ['href', 'target', 'rel'],
            'img': ['src', 'alt', 'title', 'width', 'height'],
            'ol': ['start'],
            'th': ['align'],
            'td': ['align'],
            'input': [['type', 'checkbox'], 'checked', 'disabled']
          },
          required: { input: { type: 'checkbox', disabled: true } }
        }]
      ]}
      components={{
        // 제목 컴포넌트들
        h1: ({ children, ...props }) => (
          <h1 {...props} style={{ fontSize: '2rem', fontWeight: 'bold', margin: '1.5rem 0 1rem 0', color: '#e2e8f0' }}>
            {children}
          </h1>
        ),
        h2: ({ children, ...props }) => (
          <h2 {...props} style={{ fontSize: '1.75rem', fontWeight: 'bold', margin: '1.25rem 0 0.75rem 0', color: '#e2e8f0' }}>
            {children}
          </h2>
        ),
        h3: ({ children, ...props }) => (
          <h3 {...props} style={{ fontSize: '1.5rem', fontWeight: 'bold', margin: '1rem 0 0.5rem 0', color: '#e2e8f0' }}>
            {children}
          </h3>
        ),
        h4: ({ children, ...props }) => (
          <h4 {...props} style={{ fontSize: '1.25rem', fontWeight: 'bold', margin: '0.75rem 0 0.5rem 0', color: '#e2e8f0' }}>
            {children}
          </h4>
        ),
        h5: ({ children, ...props }) => (
          <h5 {...props} style={{ fontSize: '1.125rem', fontWeight: 'bold', margin: '0.75rem 0 0.5rem 0', color: '#e2e8f0' }}>
            {children}
          </h5>
        ),
        h6: ({ children, ...props }) => (
          <h6 {...props} style={{ fontSize: '1rem', fontWeight: 'bold', margin: '0.5rem 0 0.25rem 0', color: '#e2e8f0' }}>
            {children}
          </h6>
        ),
        p: ({ children, ...props }) => (
          <p {...props} style={{ fontSize: '1rem', lineHeight: '1.7', margin: '0.4rem 0', color: '#cbd5e1' }}>
            {children}
          </p>
        ),
        strong: ({ children, ...props }) => (
          <strong {...props} style={{ fontWeight: 'bold', color: '#f1f5f9' }}>
            {children}
          </strong>
        ),
        em: ({ children, ...props }) => (
          <em {...props} style={{ fontStyle: 'italic', color: '#a78bfa' }}>
            {children}
          </em>
        ),
        // 인용구
        blockquote: ({ children, ...props }) => (
          <blockquote {...props} style={{
            borderLeft: '4px solid #8b5cf6',
            padding: '1rem 1.5rem',
            margin: '1.5rem 0',
            fontStyle: 'italic',
            background: 'rgba(139, 92, 246, 0.1)',
            borderRadius: '0 8px 8px 0',
            color: '#c4b5fd'
          }}>
            {children}
          </blockquote>
        ),
        // 코드
        code: ({ children, ...props }) => (
          <code {...props} style={{
            background: 'rgba(139, 92, 246, 0.2)',
            color: '#e879f9',
            padding: '0.2rem 0.4rem',
            borderRadius: '4px',
            fontFamily: 'Courier New, Consolas, monospace',
            fontSize: '0.9em'
          }}>
            {children}
          </code>
        ),
        // 이미지 컴포넌트 커스터마이징
        img: ({ src, alt, title, ...props }) => {
          const { width, height } = getImageDimensions(title);
          return (
            <img
              src={src}
              alt={alt}
              {...props}
              width={width ?? props.width}
              height={height ?? props.height}
              title={width ? undefined : title}
              style={{
                maxWidth: '100%',
                height: 'auto',
                aspectRatio: width && height ? `${width} / ${height}` : undefined,
                margin: '16px 0',
                borderRadius: '8px',
                display: 'block',
                boxShadow: '0 4px 12px rgba(0, 0, 0, 0.3)',
                cursor: 'pointer'
              }}
              onClick={() => src && window.open(src, '_blank')}
              loading="lazy"
            />
          );
        },
        a: ({ href, children, ...props }) => {
          if (href && YOUTUBE_REGEX.test(href)) {
            try {
              const fullUrl = href.startsWith('http') ? href : `https://${href}`;
              return <YouTubeEmbed url={fullUrl} />;
            } catch (error) {
              console.error('YouTube 임베드 오류:', error);
              return (
                <a href={href} {...props} target="_blank" rel="noopener noreferrer"
                   style={{ color: '#a78bfa', textDecoration: 'underline' }}>
                  {children || href}
                </a>
              );
            }
          }
          return (
            <a 
              href={href} 
              {...props}
              target="_blank" 
              rel="noopener noreferrer"
              style={{ color: '#a78bfa', textDecoration: 'underline', transition: 'color 0.2s ease' }}
            >
              {children}
            </a>
          );
        }
      }}
    >
      {decodedContent}
    </ReactMarkdown>
    </div>
  );
}
