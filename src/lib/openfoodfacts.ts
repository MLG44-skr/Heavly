import { supabase } from './supabase'
import type { DrinkType } from './types'

export interface ProductInfo {
  barcode: string
  name: string
  abv: number | null
  volume_ml: number | null
  type: DrinkType
  source: 'community' | 'openfoodfacts'
}

/** "500 ml", "0,5 l", "33 cl", "6 x 0,5 l" → ml pojedynczej sztuki */
export function parseVolumeMl(q?: string | null): number | null {
  if (!q) return null
  const re = /(\d+(?:[.,]\d+)?)\s*(ml|cl|l)\b/gi
  let m: RegExpExecArray | null
  let last: number | null = null
  while ((m = re.exec(q))) {
    const v = parseFloat(m[1].replace(',', '.'))
    const u = m[2].toLowerCase()
    last = u === 'l' ? v * 1000 : u === 'cl' ? v * 10 : v
  }
  return last
}

export function guessType(tags: string[] = [], name = ''): DrinkType {
  const s = (tags.join(' ') + ' ' + name).toLowerCase()
  if (/cider|cydr/.test(s)) return 'cider'
  if (/beer|piwo|lager|ipa|stout/.test(s)) return 'beer'
  if (/wine|wino|prosecco|champagne/.test(s)) return 'wine'
  if (/vodka|whisk|rum|gin|tequila|liqueur|spirit|wódka|likier/.test(s)) return 'shot'
  return 'other'
}

export async function lookupBarcode(code: string): Promise<ProductInfo | null> {
  const barcode = code.trim()
  const { data: own } = await supabase.from('products').select('*').eq('barcode', barcode).maybeSingle()
  if (own) {
    return {
      barcode,
      name: [own.brand, own.name].filter(Boolean).join(' '),
      abv: Number(own.abv),
      volume_ml: Number(own.volume_ml),
      type: own.type as DrinkType,
      source: 'community',
    }
  }
  try {
    const r = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=product_name,brands,quantity,nutriments,categories_tags`,
    )
    if (!r.ok) return null
    const j = await r.json()
    if (j.status !== 1 || !j.product) return null
    const p = j.product
    const n = p.nutriments ?? {}
    const abvRaw = n.alcohol ?? n.alcohol_100g ?? n.alcohol_value
    const abv = abvRaw != null && !Number.isNaN(Number(abvRaw)) ? Number(abvRaw) : null
    const name = [p.brands?.split(',')[0], p.product_name].filter(Boolean).join(' ').trim() || barcode
    return {
      barcode,
      name,
      abv,
      volume_ml: parseVolumeMl(p.quantity),
      type: guessType(p.categories_tags, name),
      source: 'openfoodfacts',
    }
  } catch {
    return null
  }
}
