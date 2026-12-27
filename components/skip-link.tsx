'use client'

import type { MouseEvent } from 'react'

export function SkipLink() {
  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    const main = document.querySelector('main')
    if (!main) return

    event.preventDefault()
    document.getElementById('main-content')?.removeAttribute('id')
    main.id = 'main-content'
    main.tabIndex = -1
    main.focus()
    main.scrollIntoView({ block: 'start' })
  }

  return (
    <a className="skip-link" href="#main-content" onClick={handleClick}>
      Skip to main content
    </a>
  )
}
