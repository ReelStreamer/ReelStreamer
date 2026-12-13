import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach } from 'vitest'

afterEach(cleanup)
// Voorkeuren staan in cookies: elke test begint schoon.
afterEach(() => { for (const deel of document.cookie.split('; ')) document.cookie = `${deel.split('=')[0]}=; Max-Age=0; Path=/` })
