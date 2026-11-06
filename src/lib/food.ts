import { Platform } from 'react-native';

import { uid } from './dates';
import type { FoodItem } from './types';

const API = 'https://world.openfoodfacts.org/api/v2/product';
const FIELDS = 'product_name,product_name_en,generic_name,brands,nutriments,serving_quantity,image_front_small_url';
const TIMEOUT_MS = 15000;

export interface Product {
  barcode: string;
  name: string;
  brand: string;
  kcal100: number | null;
  servingGrams: number | null;
  image: string;
}

export type Lookup = { status: 'found'; product: Product } | { status: 'notFound' } | { status: 'failed' };

export function isBarcode(text: string): boolean {
  return /^\d{8,14}$/.test(text.trim());
}

function num(value: unknown): number | null {
  const n = typeof value === 'string' ? Number(value) : value;
  return typeof n === 'number' && Number.isFinite(n) && n >= 0 ? n : null;
}

function text(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

export function parseProduct(barcode: string, json: unknown): Product | null {
  const body = json as { status?: number; product?: Record<string, unknown> } | null;
  if (!body || body.status !== 1 || !body.product) return null;
  const p = body.product;
  const nutriments = (p.nutriments ?? {}) as Record<string, unknown>;
  const kj = num(nutriments.energy_100g);
  const kcal100 = num(nutriments['energy-kcal_100g']) ?? (kj !== null ? Math.round((kj / 4.184) * 10) / 10 : null);
  const serving = num(p.serving_quantity);
  return {
    barcode,
    name: text(p.product_name) || text(p.product_name_en) || text(p.generic_name) || text(p.brands) || barcode,
    brand: text(p.brands),
    kcal100,
    servingGrams: serving !== null && serving > 0 ? serving : null,
    image: text(p.image_front_small_url),
  };
}

export async function lookupBarcode(barcode: string): Promise<Lookup> {
  const code = barcode.trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${API}/${code}.json?fields=${FIELDS}`, {
      signal: controller.signal,
      headers: Platform.OS === 'web' ? undefined : { 'User-Agent': 'Momentum/1.0 (iOS personal app)' },
    });
    if (res.status === 404) return { status: 'notFound' };
    if (!res.ok) return { status: 'failed' };
    const product = parseProduct(code, await res.json());
    return product ? { status: 'found', product } : { status: 'notFound' };
  } catch {
    return { status: 'failed' };
  } finally {
    clearTimeout(timer);
  }
}

export function defaultGrams(product: Product): number {
  return product.servingGrams ?? 100;
}

export function kcalFor(product: Product, grams: number): number | null {
  if (product.kcal100 === null) return null;
  return Math.round((product.kcal100 * grams) / 100);
}

export function foodItem(product: Product, grams: number): FoodItem | null {
  const kcal = kcalFor(product, grams);
  if (kcal === null) return null;
  return { id: uid(), name: product.name, barcode: product.barcode, grams, kcal };
}
