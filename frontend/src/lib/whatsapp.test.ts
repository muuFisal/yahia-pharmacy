import { describe, expect, it } from 'vitest'
import { buildWhatsAppUrl, extractWhatsAppPhone, normalizeWhatsAppPhone, toWhatsAppHref } from './whatsapp'

describe('normalizeWhatsAppPhone', () => {
  it('converts a local Egyptian number to international', () => {
    expect(normalizeWhatsAppPhone('01012345678')).toBe('201012345678')
  })
  it('strips symbols and spaces', () => {
    expect(normalizeWhatsAppPhone('+20 101-234-5678')).toBe('201012345678')
  })
  it('drops the 00 prefix', () => {
    expect(normalizeWhatsAppPhone('00201012345678')).toBe('201012345678')
  })
  it('keeps an already international number', () => {
    expect(normalizeWhatsAppPhone('201012345678')).toBe('201012345678')
  })
  it.each([[''], [null], [undefined], ['abc'], ['123']])('returns null for %p', (v) => {
    expect(normalizeWhatsAppPhone(v)).toBeNull()
  })
  it('returns null for more than 15 digits', () => {
    expect(normalizeWhatsAppPhone('1234567890123456')).toBeNull()
  })
})

describe('buildWhatsAppUrl', () => {
  it('encodes the text', () => {
    expect(buildWhatsAppUrl('201012345678', 'أهلاً & مرحبا')).toBe(
      'https://wa.me/201012345678?text=' + encodeURIComponent('أهلاً & مرحبا'),
    )
  })
  it('omits text when not given', () => {
    expect(buildWhatsAppUrl('201012345678')).toBe('https://wa.me/201012345678')
  })
})

describe('toWhatsAppHref', () => {
  it('keeps https whatsapp URLs', () => {
    expect(toWhatsAppHref('https://chat.whatsapp.com/abc')).toBe('https://chat.whatsapp.com/abc')
    expect(toWhatsAppHref('https://wa.me/201012345678')).toBe('https://wa.me/201012345678')
    expect(toWhatsAppHref('https://whatsapp.com/channel/xyz')).toBe('https://whatsapp.com/channel/xyz')
  })
  it('treats a phone as wa.me link', () => {
    expect(toWhatsAppHref('01012345678')).toBe('https://wa.me/201012345678')
  })
  it('rejects foreign hosts, javascript: and empty', () => {
    expect(toWhatsAppHref('https://evil.com/x')).toBeNull()
    expect(toWhatsAppHref('javascript:alert(1)')).toBeNull()
    expect(toWhatsAppHref('http://wa.me/201012345678')).toBeNull()
    expect(toWhatsAppHref('#')).toBeNull()
    expect(toWhatsAppHref('')).toBeNull()
    expect(toWhatsAppHref(null)).toBeNull()
  })
})

describe('extractWhatsAppPhone', () => {
  it.each([
    ['https://wa.me/201012345678?text=Hello%20there', '201012345678'],
    ['https://api.whatsapp.com/send?phone=201012345678&text=1%202', '201012345678'],
    ['wa.me/01012345678', '201012345678'],
    ['wa.me/201012345678?text=a%20b', '201012345678'],
    ['https://wa.me/+201012345678', '201012345678'],
    ['01012345678', '201012345678'],
    ['+20 101-234-5678', '201012345678'],
  ])('extracts %s', (input, expected) => {
    expect(extractWhatsAppPhone(input)).toBe(expected)
  })
  it.each([
    ['https://whatsapp.com/channel/0029Va1234567890abc'],
    ['https://chat.whatsapp.com/AbC123456789'],
    ['https://wa.me/%'],
    ['https://wa.me/%E0%A4%A'],
    ['https://wa.me/abc201012345678'],
    ['https://evil.com/201012345678'],
    ['javascript:alert(1)'],
    [''],
    [null],
  ])('returns null for %s', (input) => {
    expect(extractWhatsAppPhone(input)).toBeNull()
  })
})

describe('toWhatsAppHref scheme-less', () => {
  it('does not digit-scrape scheme-less links', () => {
    expect(toWhatsAppHref('wa.me/201012345678?text=a%20b')).toBe('https://wa.me/201012345678?text=a%20b')
    expect(toWhatsAppHref('evil.com/201012345678')).toBeNull()
  })
})

describe('Egyptian landlines and malformed numbers never become a wa.me link (L24 / L29)', () => {
  it.each(['02 2345 6789', '0223456789', '+20 2 2345 6789', '20 0101 234 5678', '0101234567', '01312345678'])(
    'refuses %j',
    (raw) => {
      expect(normalizeWhatsAppPhone(raw)).toBeNull()
      expect(extractWhatsAppPhone(raw)).toBeNull()
      expect(toWhatsAppHref(raw)).toBeNull()
    },
  )

  it('keeps Egyptian mobiles in every accepted form and foreign international numbers', () => {
    for (const raw of ['01012345678', '+201012345678', '00201512345678', '20 112 345 6789']) {
      expect(normalizeWhatsAppPhone(raw)).toMatch(/^201[0125]\d{8}$/)
    }
    expect(normalizeWhatsAppPhone('+966 50 123 4567')).toBe('966501234567')
  })

  it('aligns toWhatsAppHref with extractWhatsAppPhone for click-to-chat URLs', () => {
    expect(toWhatsAppHref('https://wa.me/%')).toBeNull()
    expect(extractWhatsAppPhone('https://wa.me/%')).toBeNull()
    expect(toWhatsAppHref('https://wa.me/20223456789')).toBeNull()
    expect(toWhatsAppHref('https://api.whatsapp.com/send?phone=0223456789')).toBeNull()
    expect(toWhatsAppHref('https://wa.me/201012345678')).toBe('https://wa.me/201012345678')
    // Not click-to-chat: a channel link has no phone to check and stays.
    expect(toWhatsAppHref('https://whatsapp.com/channel/abc')).toBe('https://whatsapp.com/channel/abc')
  })
})
