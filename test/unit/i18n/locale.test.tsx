// @vitest-environment jsdom
import { afterEach, describe, it, expect } from 'vitest'
import { act, renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { LocaleProvider, useLocale } from '../../../src/i18n/locale'

const wrapper = ({ children }: { children: ReactNode }) => <LocaleProvider>{children}</LocaleProvider>

describe('useLocale', () => {
  afterEach(() => localStorage.clear())

  it('should throw outside of the provider', () => {
    expect(() => renderHook(() => useLocale())).toThrow('useLocale must be used inside LocaleProvider')
  })

  it('should default to Peru and expose all countries', () => {
    const { result } = renderHook(() => useLocale(), { wrapper })

    expect(result.current.countryKey).toBe('peru')
    expect(Object.keys(result.current.countries).sort()).toEqual(['peru', 'spain'])
    expect(result.current.countries.peru).toEqual({
      label: 'Perú',
      flag: '🇵🇪',
      locale: 'es-PE',
      timeZone: 'America/Lima',
    })
    expect(result.current.countries.spain).toEqual({
      label: 'España',
      flag: '🇪🇸',
      locale: 'es-ES',
      timeZone: 'Europe/Madrid',
    })
  })

  it('should restore a stored country and ignore an unknown one', () => {
    localStorage.setItem('app-country', 'spain')
    expect(renderHook(() => useLocale(), { wrapper }).result.current.countryKey).toBe('spain')

    localStorage.setItem('app-country', 'mars')
    expect(renderHook(() => useLocale(), { wrapper }).result.current.countryKey).toBe('peru')
  })

  it('should switch country and persist the choice', () => {
    const { result } = renderHook(() => useLocale(), { wrapper })

    act(() => result.current.setCountry('spain'))

    expect(result.current.country.timeZone).toBe('Europe/Madrid')
    expect(localStorage.getItem('app-country')).toBe('spain')
  })

  it('should format a date in the time zone of the selected country', () => {
    const { result } = renderHook(() => useLocale(), { wrapper })
    const iso = '2026-06-11T19:00:00Z'

    expect(result.current.formatDateTime(iso)).toMatch(/· 2:00 PM$/)

    act(() => result.current.setCountry('spain'))

    expect(result.current.formatDateTime(iso)).toMatch(/· 9:00 PM$/)
  })

  it('should return an empty string for empty or invalid dates', () => {
    const { result } = renderHook(() => useLocale(), { wrapper })

    expect(result.current.formatDateTime('')).toBe('')
    expect(result.current.formatDateTime('not a date')).toBe('')
  })
})
