/** The building blocks of the guide pages. */
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'

/** A link to another page of the guide. */
export function Page({ to, children }: { to: string; children: ReactNode }) {
  return <Link to={`/guide/${to}`}>{children}</Link>
}

/** Commands or a file, with a button to copy them. */
export function Code({ children, name }: { children: string; name?: string }) {
  const [state, setState] = useState<'Copy' | 'Copied' | 'Select the text and copy it'>('Copy')
  const copy = () =>
    navigator.clipboard.writeText(children).then(
      () => setState('Copied'),
      () => setState('Select the text and copy it'),
    )
  return (
    <div className="guide-code">
      <div>
        <span>{name}</span>
        <button type="button" className="button small" onClick={() => void copy()}>
          {state}
        </button>
      </div>
      <pre className="code" tabIndex={0}>
        <code>{children}</code>
      </pre>
    </div>
  )
}

/** The first cell of each row is its heading. */
export function Table(props: { caption: string; head: string[]; rows: ReactNode[][] }) {
  const { caption, head, rows } = props
  return (
    <div className="table-wrap guide-table" tabIndex={0} role="region" aria-label={caption}>
      <table>
        <caption>{caption}</caption>
        <thead>
          <tr>
            {head.map((text) => (
              <th key={text} scope="col">
                {text}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(([first, ...others], i) => (
            <tr key={i}>
              <th scope="row">{first}</th>
              {others.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="note">
      <p>
        <strong>{title}</strong> {children}
      </p>
    </div>
  )
}

/** A picture of the website, from `public/guide-pictures/`. */
export function Shot(props: { name: string; size: [number, number]; alt: string; text: string }) {
  const { name, size, alt, text } = props
  return (
    <figure className="guide-shot">
      <a href={`/guide-pictures/${name}.webp`} aria-label={`Open the picture in full size: ${alt}`}>
        <img
          src={`/guide-pictures/${name}.webp`}
          alt={alt}
          width={size[0]}
          height={size[1]}
          loading="lazy"
        />
      </a>
      <figcaption>{text}</figcaption>
    </figure>
  )
}
