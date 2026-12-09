import { describe, expect, it } from 'vitest'
import { openBusiness, safeUrl, type ResolutionLink } from './links'

describe('safeUrl', () => {
  it('accepts http and https links', () => {
    expect(safeUrl(' https://docs.google.com/document/d/abc/edit ')).toBe('https://docs.google.com/document/d/abc/edit')
    expect(safeUrl('http://example.com')).toBe('http://example.com/')
  })

  it('refuses scripts, data and junk', () => {
    expect(safeUrl('javascript:alert(1)')).toBeNull()
    expect(safeUrl('data:text/html,hi')).toBeNull()
    expect(safeUrl('not a link')).toBeNull()
  })
})

describe('openBusiness', () => {
  it('keeps anything not passed or failed', () => {
    const r = (id: string, status: ResolutionLink['status']): ResolutionLink => ({ id, title: id, url: '', status })
    expect(openBusiness([r('a', 'passed'), r('b', 'on_floor'), r('c', 'failed'), r('d', 'unfinished')]).map((x) => x.id)).toEqual(['b', 'd'])
  })
})
