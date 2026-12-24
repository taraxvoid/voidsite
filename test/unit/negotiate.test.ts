import { describe, expect, test, vi } from 'vitest'
import { markdownResponse, prefersMarkdown } from '../../src/lib/negotiate'

describe('prefersMarkdown', () => {
    test.each([
        'text/markdown',
        'Text/Markdown',
        'text/markdown, text/html;q=0.9',
        'text/markdown, text/html, */*',
        'text/html;q=0.5, text/markdown;q=0.8',
        'text/markdown;q=0.5, */*;q=0.1',
        '*/*, text/markdown',
    ])('%s gets markdown', (accept) => {
        expect(prefersMarkdown(accept)).toBe(true)
    })

    test.each([
        null,
        '',
        '*/*',
        'text/*',
        'text/html, text/markdown',
        'text/html, text/markdown;q=0.9',
        'text/markdown;q=0',
        'text/markdown;q=nope',
        'text/markdown;q=0.1, */*',
        'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    ])('%s gets HTML', (accept) => {
        expect(prefersMarkdown(accept)).toBe(false)
    })
})

test('markdownResponse varies on Accept and stays out of shared caches', async () => {
    const res = markdownResponse('# Hi\n')
    expect(res.headers.get('Content-Type')).toBe('text/markdown; charset=utf-8')
    expect(res.headers.get('Vary')).toBe('Accept')
    expect(res.headers.get('Cache-Control')).toContain('private')
    expect(await res.text()).toBe('# Hi\n')
})

test('markdownResponse opts out of the route cache when there is one', () => {
    const on = { enabled: true, set: vi.fn() }
    const off = { enabled: false, set: vi.fn() }
    markdownResponse('', on)
    markdownResponse('', off)
    expect(on.set).toHaveBeenCalledWith(false)
    expect(off.set).not.toHaveBeenCalled()
})
