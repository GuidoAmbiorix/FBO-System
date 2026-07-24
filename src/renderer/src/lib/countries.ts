export interface Country {
  code: string
  name: string
  currency: string
  symbol: string
}

export const COUNTRIES: Country[] = [
  // North America
  { code: 'US', name: 'United States', currency: 'USD', symbol: 'US$' },
  { code: 'CA', name: 'Canada', currency: 'CAD', symbol: 'CA$' },
  { code: 'MX', name: 'Mexico', currency: 'MXN', symbol: 'MX$' },

  // Caribbean
  { code: 'DO', name: 'Dominican Republic', currency: 'DOP', symbol: 'RD$' },
  { code: 'PR', name: 'Puerto Rico', currency: 'USD', symbol: 'US$' },
  { code: 'CU', name: 'Cuba', currency: 'CUP', symbol: 'CU$' },
  { code: 'JM', name: 'Jamaica', currency: 'JMD', symbol: 'J$' },
  { code: 'TT', name: 'Trinidad and Tobago', currency: 'TTD', symbol: 'TT$' },
  { code: 'HT', name: 'Haiti', currency: 'HTG', symbol: 'G' },

  // Central America
  { code: 'GT', name: 'Guatemala', currency: 'GTQ', symbol: 'Q' },
  { code: 'HN', name: 'Honduras', currency: 'HNL', symbol: 'L' },
  { code: 'SV', name: 'El Salvador', currency: 'USD', symbol: 'US$' },
  { code: 'NI', name: 'Nicaragua', currency: 'NIO', symbol: 'C$' },
  { code: 'CR', name: 'Costa Rica', currency: 'CRC', symbol: '₡' },
  { code: 'PA', name: 'Panama', currency: 'USD', symbol: 'US$' },
  { code: 'BZ', name: 'Belize', currency: 'BZD', symbol: 'BZ$' },

  // South America
  { code: 'CO', name: 'Colombia', currency: 'COP', symbol: 'CO$' },
  { code: 'VE', name: 'Venezuela', currency: 'VES', symbol: 'Bs.' },
  { code: 'EC', name: 'Ecuador', currency: 'USD', symbol: 'US$' },
  { code: 'PE', name: 'Peru', currency: 'PEN', symbol: 'S/' },
  { code: 'BR', name: 'Brazil', currency: 'BRL', symbol: 'R$' },
  { code: 'AR', name: 'Argentina', currency: 'ARS', symbol: 'AR$' },
  { code: 'CL', name: 'Chile', currency: 'CLP', symbol: 'CL$' },
  { code: 'UY', name: 'Uruguay', currency: 'UYU', symbol: 'UY$' },
  { code: 'PY', name: 'Paraguay', currency: 'PYG', symbol: '₲' },
  { code: 'BO', name: 'Bolivia', currency: 'BOB', symbol: 'Bs' },

  // Europe
  { code: 'ES', name: 'Spain', currency: 'EUR', symbol: '€' },
  { code: 'DE', name: 'Germany', currency: 'EUR', symbol: '€' },
  { code: 'FR', name: 'France', currency: 'EUR', symbol: '€' },
  { code: 'IT', name: 'Italy', currency: 'EUR', symbol: '€' },
  { code: 'PT', name: 'Portugal', currency: 'EUR', symbol: '€' },
  { code: 'NL', name: 'Netherlands', currency: 'EUR', symbol: '€' },
  { code: 'GB', name: 'United Kingdom', currency: 'GBP', symbol: '£' },
  { code: 'PL', name: 'Poland', currency: 'PLN', symbol: 'zł' },
  { code: 'SE', name: 'Sweden', currency: 'SEK', symbol: 'kr' },
  { code: 'CH', name: 'Switzerland', currency: 'CHF', symbol: 'CHF' },

  // Asia-Pacific
  { code: 'CN', name: 'China', currency: 'CNY', symbol: '¥' },
  { code: 'JP', name: 'Japan', currency: 'JPY', symbol: '¥' },
  { code: 'IN', name: 'India', currency: 'INR', symbol: '₹' },
  { code: 'AE', name: 'United Arab Emirates', currency: 'AED', symbol: 'د.إ' },
  { code: 'AU', name: 'Australia', currency: 'AUD', symbol: 'A$' },
  { code: 'SG', name: 'Singapore', currency: 'SGD', symbol: 'S$' },
  { code: 'KR', name: 'South Korea', currency: 'KRW', symbol: '₩' },
  { code: 'IL', name: 'Israel', currency: 'ILS', symbol: '₪' },
  { code: 'PH', name: 'Philippines', currency: 'PHP', symbol: '₱' },
]

export function getCountry(code: string): Country {
  return COUNTRIES.find(c => c.code === code) || COUNTRIES[0]
}

export function needsExchangeRate(code: string): boolean {
  const country = getCountry(code)
  return country.currency !== 'USD'
}
