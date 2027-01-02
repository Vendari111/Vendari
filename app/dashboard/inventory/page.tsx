'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlertTriangle,
  ArrowDownUp,
  ChevronLeft,
  ChevronRight,
  CircleDollarSign,
  Edit2,
  ImagePlus,
  Minus,
  MoreHorizontal,
  Package,
  PackageCheck,
  PackageMinus,
  PackageOpen,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
} from 'lucide-react'
import { toast } from 'sonner'

import {
  addInventoryItem,
  deleteInventoryItem,
  getBusiness,
  getInventory,
  getSales,
  updateInventoryItem,
} from '@/app/actions/business'
import { VoiceInputButton } from '@/components/voice-input-button'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { LoadingButton } from '@/components/ui/loading-button'
import { PageSkeleton } from '@/components/ui/skeleton'

type InventoryItem = {
  id: number | string
  product_name: string
  product_code?: string
  code?: string
  category?: string
  quantity_in_stock: number
  reorder_level: number
  unit_cost?: number
  cost_price?: number
  selling_price?: number
  description?: string
  image?: string | null
  images?: string[]
  gallery?: string[]
  is_visible_on_storefront?: boolean
  created_at?: string
  updated_at?: string
}

type ProductForm = {
  product_name: string
  product_code: string
  category: string
  description: string
  quantity_in_stock: number
  reorder_level: number
  unit_cost: number
  selling_price: number
  images: File[]
}

type StockMode = 'add' | 'reduce' | 'correct'

const EMPTY_FORM: ProductForm = {
  product_name: '',
  product_code: '',
  category: '',
  description: '',
  quantity_in_stock: 0,
  reorder_level: 5,
  unit_cost: 0,
  selling_price: 0,
  images: [],
}

const PAGE_SIZE = 12

type CatalogPreviewItem = {
  product_name: string
  category: string
  qty_in_stock: number
  unit_cost: number
  selling_price: number
  description: string
  price_missing?: boolean
  image?: string | null
}

type ScreenshotProduct = {
  product_name: string
  selling_price: string | null
  description?: string
  category?: string
  qty_in_stock?: number | null
  image?: string | null
}

const MAX_SCREENSHOTS = 8
const MAX_SCREENSHOT_BYTES = 5 * 1024 * 1024
const MAX_SCREENSHOT_TOTAL_BYTES = 5.5 * 1024 * 1024
const SCREENSHOT_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const HEIC_TYPES = ['image/heic', 'image/heif']

// Phone screenshots can be large, so shrink them in the browser before upload when needed.

function dataUrlToFile(dataUrl: string, filename: string): File | null {
  const match = /^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/.exec(dataUrl)
  if (!match) return null
  const binary = atob(match[2])
  const bytes = new Uint8Array(binary.length)
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index)
  return new File([bytes], filename.replace(/[^\w.-]+/g, '-') || 'product.jpg', { type: match[1] })
}

async function prepareScreenshot(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file
  const maxSide = 1800
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
  const isHeic = HEIC_TYPES.includes(file.type.toLowerCase()) || /\.(heic|heif)$/i.test(file.name)
  if (!isHeic && scale === 1 && file.size <= 1.5 * 1024 * 1024) {
    bitmap.close()
    return file
  }
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bitmap.width * scale))
  canvas.height = Math.max(1, Math.round(bitmap.height * scale))
  const context = canvas.getContext('2d')
  if (!context) {
    bitmap.close()
    return file
  }
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.88))
  if (!blob || blob.size >= file.size) return file
  return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.jpg', { type: 'image/jpeg' })
}

function formatMoney(value: number) {
  return `₦${Number(value || 0).toLocaleString('en-NG', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`
}

function formatDate(value?: string) {
  if (!value) return 'Recently'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Recently'
  return date.toLocaleDateString('en-NG', { day: 'numeric', month: 'short', year: 'numeric' })
}

function stockStatus(item: InventoryItem) {
  const quantity = Number(item.quantity_in_stock || 0)
  const threshold = Number(item.reorder_level || 0)
  if (quantity <= 0) return 'out'
  if (quantity <= threshold) return 'low'
  return 'healthy'
}

function StatusBadge({ status }: { status: 'healthy' | 'low' | 'out' }) {
  const styles = {
    healthy: 'bg-positive/10 text-positive',
    low: 'bg-warning/10 text-warning',
    out: 'bg-negative/10 text-negative',
  }
  const labels = { healthy: 'In stock', low: 'Low stock', out: 'Out of stock' }
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status]}`}>
      {labels[status]}
    </span>
  )
}
export default function InventoryPage() {
  const [business, setBusiness] = useState<any>(null)
  const [inventory, setInventory] = useState<InventoryItem[]>([])
  const [sales, setSales] = useState<any[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')

  const [search, setSearch] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [category, setCategory] = useState('all')
  const [status, setStatus] = useState<'all' | 'healthy' | 'low' | 'out'>('all')
  const [sort, setSort] = useState('name-asc')
  const [page, setPage] = useState(1)

  const [productOpen, setProductOpen] = useState(false)
  const [editingId, setEditingId] = useState<number | string | null>(null)
  const [form, setForm] = useState<ProductForm>(EMPTY_FORM)
  const [saving, setSaving] = useState(false)
  const savingRef = useRef(false)
  const [imagePreviews, setImagePreviews] = useState<string[]>([])

  const [detailItem, setDetailItem] = useState<InventoryItem | null>(null)
  const [stockItem, setStockItem] = useState<InventoryItem | null>(null)
  const [stockMode, setStockMode] = useState<StockMode>('add')
  const [stockAmount, setStockAmount] = useState('')
  const [stockSaving, setStockSaving] = useState(false)
  const [deleteItem, setDeleteItem] = useState<InventoryItem | null>(null)
  const [deleteSaving, setDeleteSaving] = useState(false)

  const [importOpen, setImportOpen] = useState(false)
  const [catalogText, setCatalogText] = useState('')
  const [catalogPreview, setCatalogPreview] = useState<CatalogPreviewItem[]>([])
  const [catalogImporting, setCatalogImporting] = useState(false)
  const [screenshotFiles, setScreenshotFiles] = useState<File[]>([])
  const [screenshotReading, setScreenshotReading] = useState(false)
  const [screenshotError, setScreenshotError] = useState('')
  const [previewSource, setPreviewSource] = useState<'file' | 'screenshots' | null>(null)

  useEffect(() => {
    const timeout = window.setTimeout(() => setDebouncedSearch(search.trim().toLowerCase()), 250)
    return () => window.clearTimeout(timeout)
  }, [search])

  useEffect(() => {
    return () => imagePreviews.forEach((preview) => preview.startsWith('blob:') && URL.revokeObjectURL(preview))
  }, [imagePreviews])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, category, status, sort])

  const loadData = async () => {
    setLoadError('')
    try {
      const businessData = await getBusiness()
      if (!businessData) {
        window.location.href = '/dashboard'
        return
      }
      setBusiness(businessData)
      const [inventoryResult, salesResult] = await Promise.all([
        getInventory(businessData.id),
        getSales(businessData.id),
      ])
      if (!inventoryResult.success) {
        setLoadError('error' in inventoryResult ? inventoryResult.error : 'Failed to load inventory')
        setInventory([])
      } else {
        setInventory(inventoryResult.data || [])
      }
      setSales(salesResult.success ? salesResult.data || [] : [])
    } catch (error) {
      console.error('[Inventory] Error:', error)
      setLoadError('Failed to load inventory')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    void loadData()
  }, [])

  const openCreate = () => {
    setEditingId(null)
    setForm(EMPTY_FORM)
    setImagePreviews([])
    setProductOpen(true)
  }

  const openEdit = (item: InventoryItem) => {
    setEditingId(item.id)
    setForm({
      product_name: item.product_name,
      product_code: item.product_code || item.code || '',
      category: item.category || '',
      description: item.description || '',
      quantity_in_stock: Number(item.quantity_in_stock || 0),
      reorder_level: Number(item.reorder_level || 5),
      unit_cost: Number(item.unit_cost ?? item.cost_price ?? 0),
      selling_price: Number(item.selling_price || 0),
      images: [],
    })
    setImagePreviews(item.images?.length ? item.images : item.image ? [item.image] : [])
    setDetailItem(null)
    setProductOpen(true)
  }

  const openDetail = (item: InventoryItem) => setDetailItem(item)

  const openStock = (item: InventoryItem) => {
    setStockItem(item)
    setStockMode('add')
    setStockAmount('')
  }

  const handleVoiceExtracted = (voiceData: any) => {
    setForm((current) => ({
      ...current,
      product_name: voiceData.product_name || current.product_name,
      quantity_in_stock: voiceData.quantity_in_stock !== undefined ? Number(voiceData.quantity_in_stock) : current.quantity_in_stock,
      unit_cost: voiceData.unit_cost !== undefined ? Number(voiceData.unit_cost) : current.unit_cost,
      selling_price: voiceData.selling_price !== undefined ? Number(voiceData.selling_price) : current.selling_price,
    }))
  }

  const handleSaveProduct = async (event: React.FormEvent) => {
    event.preventDefault()
    if (savingRef.current) return
    if (!form.product_name.trim()) {
      toast.error('Product name is required')
      return
    }
    if (!Number.isInteger(form.quantity_in_stock) || form.quantity_in_stock < 0) {
      toast.error('Stock quantity cannot be negative')
      return
    }
    if (!Number.isInteger(form.reorder_level) || form.reorder_level < 0) {
      toast.error('Reorder level cannot be negative')
      return
    }
    if (form.unit_cost < 0 || form.selling_price < 0) {
      toast.error('Prices cannot be negative')
      return
    }

    savingRef.current = true
    setSaving(true)
    try {
      const payload = {
        product_name: form.product_name.trim(),
        product_code: form.product_code.trim(),
        category: form.category.trim(),
        description: form.description.trim(),
        quantity_in_stock: form.quantity_in_stock,
        reorder_level: form.reorder_level,
        unit_cost: form.unit_cost,
        selling_price: form.selling_price,
        images: form.images,
      }
      const result = editingId
        ? await updateInventoryItem(business.id, String(editingId), payload)
        : await addInventoryItem(business.id, payload)

      if (!result.success) {
        toast.error(result.error)
        return
      }

      toast.success(editingId ? 'Product updated' : 'Product added')
      setProductOpen(false)
      await loadData()
    } catch (error) {
      console.error('[Inventory] Save error:', error)
      toast.error('The product could not be saved')
    } finally {
      savingRef.current = false
      setSaving(false)
    }
  }

  const handleImageChange = (files: FileList | null) => {
    const selected = Array.from(files || []).slice(0, 6)
    setForm((current) => ({ ...current, images: selected }))
    imagePreviews.forEach((preview) => preview.startsWith('blob:') && URL.revokeObjectURL(preview))
    setImagePreviews(selected.map((file) => URL.createObjectURL(file)))
  }

  const handleStockAdjust = async () => {
    if (!stockItem) return
    const amount = Number(stockAmount)
    if (!Number.isInteger(amount) || amount < 0) {
      toast.error('Enter a valid stock quantity')
      return
    }

    const current = Number(stockItem.quantity_in_stock || 0)
    const resulting =
      stockMode === 'add'
        ? current + amount
        : stockMode === 'reduce'
          ? current - amount
          : amount
    if (resulting < 0) {
      toast.error('The resulting quantity cannot be negative')
      return
    }

    setStockSaving(true)
    try {
      const result = await updateInventoryItem(business.id, String(stockItem.id), {
        quantity_in_stock: resulting,
      })
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(
        stockMode === 'add'
          ? `Added ${amount} to ${stockItem.product_name}`
          : stockMode === 'reduce'
            ? `Removed ${amount} from ${stockItem.product_name}`
            : `Stock corrected to ${amount}`,
      )
      setStockItem(null)
      setStockAmount('')
      await loadData()
    } finally {
      setStockSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!deleteItem) return
    setDeleteSaving(true)
    try {
      const result = await deleteInventoryItem(business.id, String(deleteItem.id))
      if (!result.success) {
        toast.error(result.error)
        return
      }
      toast.success(`${deleteItem.product_name} deleted`)
      setDeleteItem(null)
      setDetailItem(null)
      await loadData()
    } finally {
      setDeleteSaving(false)
    }
  }

  const parseCatalog = (text: string) => {
    const cleaned = text.trim()
    if (!cleaned) return []
    try {
      const parsed = JSON.parse(cleaned)
      const entries = Array.isArray(parsed) ? parsed : Array.isArray(parsed.items) ? parsed.items : []
      return entries
        .map((entry: any) => ({
          product_name: String(entry.product_name || entry.name || entry.title || '').trim(),
          category: String(entry.category || '').trim(),
          qty_in_stock: Math.max(0, Math.round(Number(entry.qty_in_stock ?? entry.quantity ?? entry.stock ?? 0))),
          unit_cost: Math.max(0, Number(entry.unit_cost ?? entry.cost_price ?? 0)),
          selling_price: Math.max(0, Number(entry.selling_price ?? entry.price ?? 0)),
          description: String(entry.description || '').trim(),
        }))
        .filter((entry: { product_name: string }) => Boolean(entry.product_name))
    } catch {
      const lines = cleaned.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
      if (lines.length < 2) return []
      const headers = lines[0].split(',').map((header) => header.trim().toLowerCase().replace(/[^a-z]/g, ''))
      return lines.slice(1).map((line) => {
        const cells = line.split(',').map((cell) => cell.trim())
        const entry: Record<string, string> = {}
        headers.forEach((header, index) => {
          entry[header] = cells[index] || ''
        })
        const selling = Number(entry.sellingprice || entry.price || entry.amount || 0)
        const cost = Number(entry.unitcost || entry.costprice || entry.cost || 0)
        return {
          product_name: entry.productname || entry.name || entry.title || '',
          category: entry.category || '',
          qty_in_stock: Math.max(0, Math.round(Number(entry.qtyinstock || entry.quantity || entry.stock || 0))),
          unit_cost: cost,
          selling_price: selling,
          description: entry.description || '',
        }
      }).filter((entry) => Boolean(entry.product_name))
    }
  }

  const handleCatalogFile = async (file: File) => {
    const text = await file.text()
    setCatalogText(text)
    setCatalogPreview(parseCatalog(text))
    setPreviewSource('file')
  }

  const handleCatalogPreview = () => {
    const preview = parseCatalog(catalogText)
    setCatalogPreview(preview)
    setPreviewSource('file')
    if (!preview.length) toast.error('No recognizable products were found')
  }

  const handleScreenshotSelect = (files: FileList | null) => {
    setScreenshotError('')
    const selected = Array.from(files || [])
    if (!selected.length) return
    const unsupported = selected.find((file) => {
      const type = file.type.toLowerCase()
      if (SCREENSHOT_TYPES.includes(type) || HEIC_TYPES.includes(type)) return false
      // Some phones leave the type empty, so fall back to the file extension.
      return !(type === '' && /\.(jpe?g|png|webp|heic|heif)$/i.test(file.name))
    })
    if (unsupported) {
      setScreenshotError(`"${unsupported.name}" is not a supported image. Use JPG, PNG, or WEBP screenshots.`)
      return
    }
    if (selected.length > MAX_SCREENSHOTS) {
      setScreenshotError(`Choose up to ${MAX_SCREENSHOTS} images at a time.`)
      return
    }
    const tooLarge = selected.find((file) => file.size > MAX_SCREENSHOT_BYTES * 4)
    if (tooLarge) {
      setScreenshotError(`"${tooLarge.name}" is too large. Use an image under 20 MB.`)
      return
    }
    setScreenshotFiles(selected)
  }

  const handleScreenshotRead = async () => {
    if (!screenshotFiles.length) {
      setScreenshotError('Choose at least one screenshot or photo first.')
      return
    }
    setScreenshotError('')
    setScreenshotReading(true)
    try {
      const prepared: File[] = []
      for (const file of screenshotFiles) {
        const ready = await prepareScreenshot(file)
        const isHeic = HEIC_TYPES.includes(file.type.toLowerCase()) || /\.(heic|heif)$/i.test(file.name)
        if (isHeic && !SCREENSHOT_TYPES.includes(ready.type.toLowerCase())) {
          setScreenshotError(`"${file.name}" is an iPhone HEIC photo that this browser could not convert. Take a screenshot instead, or save it as JPG.`)
          return
        }
        prepared.push(ready)
      }
      const tooLarge = prepared.find((file) => file.size > MAX_SCREENSHOT_BYTES)
      if (tooLarge) {
        setScreenshotError(`"${tooLarge.name}" is larger than 5 MB. Crop it or take a smaller screenshot.`)
        return
      }
      if (prepared.reduce((sum, file) => sum + file.size, 0) > MAX_SCREENSHOT_TOTAL_BYTES) {
        setScreenshotError('These images are too large together. Upload fewer images at a time.')
        return
      }
      const formData = new FormData()
      prepared.forEach((file) => formData.append('images', file))
      const response = await fetch(`/api/inventory/screenshot-import?businessId=${encodeURIComponent(String(business.id))}`, {
        method: 'POST',
        body: formData,
      })
      const result = await response.json().catch(() => null) as { success?: boolean; error?: string; data?: { products?: ScreenshotProduct[]; detail?: string } } | null
      if (!result || !result.success) {
        setScreenshotError(result?.error || 'Could not read these screenshots. Please try again.')
        return
      }
      const products = result.data?.products || []
      if (!products.length) {
        setScreenshotError(result.data?.detail || 'No products were found in these images. Try clearer screenshots of your catalog or price list.')
        return
      }
      setCatalogPreview(products.map((product) => {
        const price = product.selling_price === null || product.selling_price === undefined ? null : Number(product.selling_price)
        return {
          product_name: product.product_name,
          category: product.category || '',
          qty_in_stock: Math.max(0, Math.round(Number(product.qty_in_stock ?? 0))),
          unit_cost: 0,
          selling_price: price !== null && Number.isFinite(price) ? Math.max(0, price) : 0,
          description: product.description || '',
          price_missing: price === null,
          image: product.image || null,
        }
      }))
      setPreviewSource('screenshots')
      toast.success(result.data?.detail || `Found ${products.length} products`)
    } catch (error) {
      console.error('[Inventory] Screenshot import failed:', error)
      const message = error instanceof Error ? error.message : ''
      setScreenshotError(message ? `Could not read these screenshots. ${message}` : 'Could not read these screenshots. Please try again.')
    } finally {
      setScreenshotReading(false)
    }
  }

  const updatePreviewItem = (index: number, updates: Partial<CatalogPreviewItem>) => {
    setCatalogPreview((items) => items.map((item, itemIndex) => (itemIndex === index ? { ...item, ...updates } : item)))
  }

  const removePreviewItem = (index: number) => {
    setCatalogPreview((items) => items.filter((_, itemIndex) => itemIndex !== index))
  }

  const handleCatalogImport = async () => {
    if (!catalogPreview.length) {
      toast.error('Preview a catalog before importing')
      return
    }
    const rows = catalogPreview.filter((item) => item.product_name.trim())
    if (!rows.length) {
      toast.error('Add a product name to at least one row before importing')
      return
    }
    setCatalogImporting(true)
    let created = 0
    let failed = 0
    for (const item of rows) {
      const result = await addInventoryItem(business.id, {
        product_name: item.product_name.trim(),
        product_code: '',
        category: item.category,
        quantity_in_stock: item.qty_in_stock,
        reorder_level: 5,
        unit_cost: item.unit_cost,
        selling_price: item.selling_price,
        description: item.description,
        image: item.image ? dataUrlToFile(item.image, `${item.product_name.trim() || 'product'}.jpg`) : null,
      })
      if (result.success) created += 1
      else failed += 1
    }
    setCatalogImporting(false)
    setCatalogPreview([])
    setCatalogText('')
    setScreenshotFiles([])
    setScreenshotError('')
    setPreviewSource(null)
    if (created) {
      toast.success(`Imported ${created} products${failed ? `; ${failed} could not be imported` : ''}`)
      await loadData()
    } else {
      toast.error('No products were imported')
    }
  }


  const metrics = useMemo(() => {
    const totalQuantity = inventory.reduce((sum, item) => sum + Number(item.quantity_in_stock || 0), 0)
    const low = inventory.filter((item) => stockStatus(item) === 'low').length
    const out = inventory.filter((item) => stockStatus(item) === 'out').length
    const healthy = inventory.filter((item) => stockStatus(item) === 'healthy').length
    const costValue = inventory.reduce(
      (sum, item) => sum + Number(item.unit_cost ?? item.cost_price ?? 0) * Number(item.quantity_in_stock || 0),
      0,
    )
    return { totalQuantity, low, out, healthy, costValue }
  }, [inventory])

  const categories = useMemo(
    () => Array.from(new Set(inventory.map((item) => item.category?.trim()).filter((value): value is string => Boolean(value)))).sort(),
    [inventory],
  )

  const filteredInventory = useMemo(() => {
    const searchText = debouncedSearch.toLowerCase()
    const result = inventory.filter((item) => {
      const code = item.product_code || item.code || ''
      const matchesSearch =
        !searchText ||
        item.product_name.toLowerCase().includes(searchText) ||
        code.toLowerCase().includes(searchText)
      const matchesCategory = category === 'all' || item.category === category
      const matchesStatus = status === 'all' || stockStatus(item) === status
      return matchesSearch && matchesCategory && matchesStatus
    })

    return [...result].sort((a, b) => {
      if (sort === 'name-desc') return b.product_name.localeCompare(a.product_name)
      if (sort === 'price-asc') return Number(a.selling_price || 0) - Number(b.selling_price || 0)
      if (sort === 'price-desc') return Number(b.selling_price || 0) - Number(a.selling_price || 0)
      if (sort === 'quantity-asc') return Number(a.quantity_in_stock || 0) - Number(b.quantity_in_stock || 0)
      if (sort === 'quantity-desc') return Number(b.quantity_in_stock || 0) - Number(a.quantity_in_stock || 0)
      if (sort === 'updated-desc') return String(b.updated_at || '').localeCompare(String(a.updated_at || ''))
      return a.product_name.localeCompare(b.product_name)
    })
  }, [inventory, debouncedSearch, category, status, sort])

  const totalPages = Math.max(1, Math.ceil(filteredInventory.length / PAGE_SIZE))
  const pagedInventory = filteredInventory.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)

  const attentionItems = inventory
    .filter((item) => stockStatus(item) === 'out' || stockStatus(item) === 'low')
    .sort((a, b) => Number(a.quantity_in_stock || 0) - Number(b.quantity_in_stock || 0))
    .slice(0, 5)

  const recentlyUpdated = [...inventory]
    .sort((a, b) => String(b.updated_at || b.created_at || '').localeCompare(String(a.updated_at || a.created_at || '')))
    .slice(0, 5)

  const stockAmountNumber = Number(stockAmount)
  const stockResult =
    stockItem
      ? stockMode === 'add'
        ? Number(stockItem.quantity_in_stock || 0) + (Number.isFinite(stockAmountNumber) ? stockAmountNumber : 0)
        : stockMode === 'reduce'
          ? Number(stockItem.quantity_in_stock || 0) - (Number.isFinite(stockAmountNumber) ? stockAmountNumber : 0)
          : (Number.isFinite(stockAmountNumber) ? stockAmountNumber : 0)
      : 0

  if (loading) {
    return (
      <div className="dashboard-page">
        <PageSkeleton />
      </div>
    )
  }

  return (
    <div className="dashboard-page">
      <main className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display text-3xl font-semibold text-ink md:text-4xl">Inventory</h1>
              <span className="rounded-full border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text-secondary">
                {inventory.length} products
              </span>
            </div>
            <p className="mt-2 text-sm text-text-secondary md:text-base">
              Know what is on the shelf and what needs attention.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outline" onClick={() => setImportOpen(true)} className="min-h-11">
              <Upload className="mr-2 h-4 w-4" />
              Import
            </Button>
            <Button onClick={openCreate} className="dashboard-primary min-h-11">
              <Plus className="mr-2 h-4 w-4" />
              Add Product
            </Button>
          </div>
        </header>

        {loadError && (
          <div className="flex items-center justify-between rounded-xl border border-negative/20 bg-negative/5 px-4 py-3 text-sm text-negative">
            <span>{loadError}</span>
            <Button variant="outline" size="sm" onClick={() => void loadData()}>
              <RefreshCw className="mr-2 h-4 w-4" />
              Retry
            </Button>
          </div>
        )}

        <section aria-label="Inventory performance" className="grid grid-cols-2 gap-3 lg:grid-cols-5">
          {[
            { label: 'Total products', value: inventory.length, icon: Package, tone: 'text-blue' },
            { label: 'Units in stock', value: metrics.totalQuantity, icon: PackageCheck, tone: 'text-positive' },
            { label: 'Low stock', value: metrics.low, icon: AlertTriangle, tone: 'text-warning' },
            { label: 'Out of stock', value: metrics.out, icon: PackageMinus, tone: 'text-negative' },
            { label: 'Inventory cost value', value: formatMoney(metrics.costValue), icon: CircleDollarSign, tone: 'text-blue', wide: true },
          ].map((metric) => (
            <article key={metric.label} className={`dashboard-panel p-4 ${metric.wide ? 'col-span-2 lg:col-span-1' : ''}`}>
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-medium text-text-muted">{metric.label}</p>
                <metric.icon className={`h-4 w-4 shrink-0 ${metric.tone}`} />
              </div>
              <p className={`mt-3 font-mono text-xl font-semibold text-ink ${metric.wide ? 'break-words text-lg' : ''}`}>
                {metric.value}
              </p>
            </article>
          ))}
        </section>

        <section className="grid gap-4 lg:grid-cols-[1.25fr_0.75fr]">
          <article className="dashboard-panel p-5">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Stock health</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">
                  {inventory.length ? 'Your stock position' : 'No stock position yet'}
                </h2>
              </div>
              {inventory.length > 0 && (
                <span className="rounded-full bg-positive/10 px-2.5 py-1 text-xs font-semibold text-positive">
                  {Math.round((metrics.healthy / inventory.length) * 100)}% healthy
                </span>
              )}
            </div>
            {inventory.length > 0 ? (
              <>
                <div className="mt-5 flex h-3 overflow-hidden rounded-full bg-bg">
                  {metrics.healthy > 0 && (
                    <div className="bg-positive" style={{ width: `${(metrics.healthy / inventory.length) * 100}%` }} />
                  )}
                  {metrics.low > 0 && (
                    <div className="bg-warning" style={{ width: `${(metrics.low / inventory.length) * 100}%` }} />
                  )}
                  {metrics.out > 0 && (
                    <div className="bg-negative" style={{ width: `${(metrics.out / inventory.length) * 100}%` }} />
                  )}
                </div>
                <div className="mt-4 grid grid-cols-3 gap-2">
                  {[
                    { label: 'In stock', value: metrics.healthy, color: 'bg-positive' },
                    { label: 'Low stock', value: metrics.low, color: 'bg-warning' },
                    { label: 'Out of stock', value: metrics.out, color: 'bg-negative' },
                  ].map((item) => (
                    <div key={item.label} className="rounded-lg bg-bg px-3 py-3">
                      <div className="flex items-center gap-2 text-xs text-text-secondary">
                        <span className={`h-2 w-2 rounded-full ${item.color}`} />
                        {item.label}
                      </div>
                      <p className="mt-1 font-mono text-lg font-semibold text-ink">{item.value}</p>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="mt-5 rounded-xl bg-bg px-4 py-6 text-sm text-text-secondary">
                Add a product to start tracking stock health.
              </div>
            )}
          </article>

          <article className="dashboard-panel p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Needs attention</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">{attentionItems.length} alerts</h2>
              </div>
              <AlertTriangle className="h-5 w-5 text-warning" />
            </div>
            {attentionItems.length ? (
              <div className="mt-4 space-y-2">
                {attentionItems.map((item) => {
                  const itemStatus = stockStatus(item)
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openDetail(item)}
                      className="flex min-h-14 w-full items-center gap-3 rounded-lg border border-border px-3 py-2 text-left transition hover:border-blue/40 hover:bg-bg"
                    >
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${itemStatus === 'out' ? 'bg-negative' : 'bg-warning'}`} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-semibold text-ink">{item.product_name}</span>
                        <span className="text-xs text-text-muted">
                          {itemStatus === 'out'
                            ? 'No units left'
                            : `${item.quantity_in_stock} left · reorder at ${item.reorder_level}`}
                        </span>
                      </span>
                      <ChevronRight className="h-4 w-4 shrink-0 text-text-muted" />
                    </button>
                  )
                })}
              </div>
            ) : (
              <div className="mt-4 flex min-h-32 flex-col items-center justify-center rounded-xl bg-positive/5 text-center">
                <PackageCheck className="h-7 w-7 text-positive" />
                <p className="mt-2 text-sm font-semibold text-ink">Stock looks healthy</p>
                <p className="mt-1 text-xs text-text-muted">No products are below their reorder level.</p>
              </div>
            )}
          </article>
        </section>

        <section className="grid gap-4 lg:grid-cols-[1fr_1fr]">
          <article className="dashboard-panel p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Recent updates</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-ink">Latest product activity</h2>
              </div>
              <RefreshCw className="h-4 w-4 text-text-muted" />
            </div>
            {recentlyUpdated.length ? (
              <div className="mt-4 divide-y divide-border">
                {recentlyUpdated.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openDetail(item)}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg">
                      {item.image ? (
                        <img src={item.image} alt="" className="h-full w-full object-cover" />
                      ) : (
                        <Package className="h-5 w-5 text-text-muted" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{item.product_name}</p>
                      <p className="text-xs text-text-muted">Updated {formatDate(item.updated_at || item.created_at)}</p>
                    </div>
                    <StatusBadge status={stockStatus(item)} />
                  </button>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-bg px-4 py-6 text-center text-sm text-text-secondary">
                Recent product activity will appear here.
              </p>
            )}
          </article>

          <article className="dashboard-panel p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Sales-linked stock</p>
                <h2 className="mt-1 font-display text-lg font-semibold text-ink">Recent stock reductions</h2>
              </div>
              <ArrowDownUp className="h-4 w-4 text-text-muted" />
            </div>
            {sales.length ? (
              <div className="mt-4 divide-y divide-border">
                {sales.slice(0, 5).map((sale) => (
                  <div key={sale.id} className="flex min-h-14 items-center gap-3 py-2">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-negative/10">
                      <Minus className="h-4 w-4 text-negative" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{sale.product_name}</p>
                      <p className="text-xs text-text-muted">{formatDate(sale.sold_at)}</p>
                    </div>
                    <p className="font-mono text-sm font-semibold text-negative">−{Number(sale.quantity || 0)}</p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-5 rounded-xl bg-bg px-4 py-6 text-center text-sm text-text-secondary">
                Stock reductions from recorded sales will appear here.
              </p>
            )}
          </article>
        </section>

        <section className="dashboard-panel overflow-hidden" aria-label="Product catalogue">
          <div className="border-b border-border p-4 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-muted">Catalogue</p>
                <h2 className="mt-1 font-display text-xl font-semibold text-ink">Products</h2>
              </div>
              <span className="text-xs text-text-muted">{filteredInventory.length} of {inventory.length}</span>
            </div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-[minmax(180px,1fr)_180px_170px_190px]">
              <label className="relative">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-text-muted" />
                <span className="sr-only">Search products</span>
                <Input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Search name or SKU"
                  className="h-11 pl-9"
                />
              </label>
              <select
                value={category}
                onChange={(event) => setCategory(event.target.value)}
                className="dashboard-input h-11 w-full px-3 text-sm"
                aria-label="Filter by category"
              >
                <option value="all">All categories</option>
                {categories.map((value) => (
                  <option key={value} value={value}>{value}</option>
                ))}
              </select>
              <select
                value={status}
                onChange={(event) => setStatus(event.target.value as typeof status)}
                className="dashboard-input h-11 w-full px-3 text-sm"
                aria-label="Filter by stock status"
              >
                <option value="all">All stock states</option>
                <option value="healthy">In stock</option>
                <option value="low">Low stock</option>
                <option value="out">Out of stock</option>
              </select>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="dashboard-input h-11 w-full px-3 text-sm"
                aria-label="Sort products"
              >
                <option value="name-asc">Name: A to Z</option>
                <option value="name-desc">Name: Z to A</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="quantity-asc">Quantity: low to high</option>
                <option value="quantity-desc">Quantity: high to low</option>
                <option value="updated-desc">Recently updated</option>
              </select>
            </div>
            {(search || category !== 'all' || status !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('')
                  setCategory('all')
                  setStatus('all')
                }}
                className="mt-3 min-h-11 text-sm font-semibold text-blue"
              >
                Clear filters
              </button>
            )}
          </div>

          {pagedInventory.length ? (
            <>
              <div className="hidden max-w-full overflow-x-auto lg:block">
                <table className="dashboard-table w-full text-sm">
                  <thead>
                    <tr className="border-b border-border bg-bg/70 text-left text-xs uppercase tracking-[0.08em] text-text-muted">
                      <th className="px-5 py-3 font-semibold">Product</th>
                      <th className="px-4 py-3 font-semibold">Category</th>
                      <th className="px-4 py-3 font-semibold">Price</th>
                      <th className="px-4 py-3 font-semibold">Stock</th>
                      <th className="px-4 py-3 font-semibold">Status</th>
                      <th className="w-14 px-3 py-3"><span className="sr-only">Actions</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {pagedInventory.map((item) => (
                      <tr key={item.id}>
                        <td className="px-5 py-3">
                          <button type="button" onClick={() => openDetail(item)} className="flex min-w-0 items-center gap-3 text-left">
                            <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg">
                              {item.image ? (
                                <img src={item.image} alt="" className="h-full w-full object-cover" />
                              ) : (
                                <Package className="h-5 w-5 text-text-muted" />
                              )}
                            </div>
                            <span className="min-w-0">
                              <span className="block max-w-56 truncate font-semibold text-ink">{item.product_name}</span>
                              <span className="block text-xs text-text-muted">{item.product_code || item.code || 'No SKU'}</span>
                            </span>
                          </button>
                        </td>
                        <td className="px-4 py-3 text-text-secondary">{item.category || 'Uncategorised'}</td>
                        <td className="px-4 py-3 font-mono text-ink">{formatMoney(Number(item.selling_price || 0))}</td>
                        <td className="px-4 py-3">
                          <span className="font-mono font-semibold text-ink">{item.quantity_in_stock}</span>
                          <span className="ml-1 text-xs text-text-muted">units</span>
                        </td>
                        <td className="px-4 py-3"><StatusBadge status={stockStatus(item)} /></td>
                        <td className="px-3 py-3">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-11 w-11" aria-label={`Actions for ${item.product_name}`}>
                                <MoreHorizontal className="h-5 w-5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openDetail(item)}>View details</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openEdit(item)}>Edit product</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openStock(item)}>Adjust stock</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-negative" onSelect={() => setDeleteItem(item)}>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-3 p-3 lg:hidden">
                {pagedInventory.map((item) => (
                  <article key={item.id} className="rounded-xl border border-border bg-surface p-3">
                    <div className="flex gap-3">
                      <button type="button" onClick={() => openDetail(item)} className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-bg">
                        {item.image ? (
                          <img src={item.image} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <Package className="h-7 w-7 text-text-muted" />
                        )}
                      </button>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-start justify-between gap-2">
                          <button type="button" onClick={() => openDetail(item)} className="min-w-0 text-left">
                            <p className="truncate font-semibold text-ink">{item.product_name}</p>
                            <p className="mt-0.5 text-xs text-text-muted">{item.product_code || item.code || 'No SKU'}</p>
                          </button>
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" className="h-11 w-11 shrink-0" aria-label={`Actions for ${item.product_name}`}>
                                <MoreHorizontal className="h-5 w-5" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem onSelect={() => openDetail(item)}>View details</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openEdit(item)}>Edit product</DropdownMenuItem>
                              <DropdownMenuItem onSelect={() => openStock(item)}>Adjust stock</DropdownMenuItem>
                              <DropdownMenuSeparator />
                              <DropdownMenuItem className="text-negative" onSelect={() => setDeleteItem(item)}>Delete</DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </div>
                        <p className="mt-2 font-mono text-sm font-semibold text-ink">{formatMoney(Number(item.selling_price || 0))}</p>
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-border pt-3">
                      <div>
                        <p className="text-xs text-text-muted">Available</p>
                        <p className="mt-0.5 font-mono text-sm font-semibold text-ink">{item.quantity_in_stock} units</p>
                      </div>
                      <StatusBadge status={stockStatus(item)} />
                    </div>
                  </article>
                ))}
              </div>

              <div className="flex items-center justify-between border-t border-border px-4 py-3">
                <p className="text-xs text-text-muted">
                  Page {page} of {totalPages}
                </p>
                <div className="flex gap-2">
                  <Button variant="outline" size="icon" className="h-11 w-11" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))} aria-label="Previous page">
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" className="h-11 w-11" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))} aria-label="Next page">
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </>
          ) : (
            <div className="dashboard-empty px-4 py-12">
              {inventory.length === 0 ? (
                <>
                  <PackageOpen className="h-10 w-10 text-blue" />
                  <h3 className="font-display text-lg font-semibold text-ink">Your catalogue is ready</h3>
                  <p className="max-w-sm text-sm">Add your first product to start tracking stock, prices, and low-stock alerts.</p>
                  <Button onClick={openCreate} className="dashboard-primary min-h-11">
                    <Plus className="mr-2 h-4 w-4" />
                    Add first product
                  </Button>
                </>
              ) : (
                <>
                  <Search className="h-9 w-9 text-text-muted" />
                  <h3 className="font-display text-lg font-semibold text-ink">No products match</h3>
                  <p className="text-sm">Try another name, SKU, category, or stock state.</p>
                  <Button variant="outline" onClick={() => { setSearch(''); setCategory('all'); setStatus('all') }}>Clear filters</Button>
                </>
              )}
            </div>
          )}
        </section>
      </main>

      <Dialog open={productOpen} onOpenChange={setProductOpen}>
        <DialogContent className="flex max-h-[calc(100dvh-1.5rem)] flex-col gap-0 overflow-hidden rounded-t-2xl border border-border bg-surface p-0 sm:max-h-[90vh] sm:max-w-2xl sm:rounded-2xl [&>div:first-child]:hidden">
          <div className="mx-auto mt-2.5 h-1.5 w-12 shrink-0 rounded-full bg-border sm:hidden" />
          <form onSubmit={handleSaveProduct} className="flex min-h-0 flex-1 flex-col">
            <DialogHeader className="shrink-0 border-b border-border px-5 pb-4 pt-3 pr-14 text-left sm:px-6 sm:pt-5 sm:pr-14">
              <DialogTitle className="font-display text-xl font-semibold text-ink">
                {editingId ? 'Edit product' : 'Add product'}
              </DialogTitle>
              <DialogDescription className="text-text-secondary">
                {editingId ? 'Update the details stored for this product.' : 'Create a product and set its current stock.'}
              </DialogDescription>
            </DialogHeader>

            <div className="flex-1 space-y-6 overflow-y-auto px-5 py-5 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="font-display text-sm font-semibold text-ink">Product information</h3>
                {!editingId && (
                  <VoiceInputButton
                    context="inventory"
                    businessId={business.id}
                    onExtracted={handleVoiceExtracted}
                    className="shrink-0 whitespace-nowrap border-border bg-bg text-xs text-ink hover:border-blue hover:bg-surface hover:text-blue"
                  />
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="product-name">Product name *</Label>
                  <Input
                    id="product-name"
                    value={form.product_name}
                    onChange={(event) => setForm((current) => ({ ...current, product_name: event.target.value }))}
                    className="mt-1.5 h-11"
                    placeholder="e.g. Premium Ankara"
                    required
                  />
                </div>
                <div>
                  <Label htmlFor="product-sku">SKU or product code</Label>
                  <Input
                    id="product-sku"
                    value={form.product_code}
                    onChange={(event) => setForm((current) => ({ ...current, product_code: event.target.value }))}
                    className="mt-1.5 h-11"
                    placeholder="SKU-001"
                  />
                </div>
                <div>
                  <Label htmlFor="product-category">Category</Label>
                  <Input
                    id="product-category"
                    value={form.category}
                    onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                    className="mt-1.5 h-11"
                    placeholder="e.g. Textiles"
                  />
                </div>
                <div className="sm:col-span-2">
                  <Label htmlFor="product-description">Description</Label>
                  <textarea
                    id="product-description"
                    value={form.description}
                    onChange={(event) => setForm((current) => ({ ...current, description: event.target.value }))}
                    className="dashboard-input mt-1.5 min-h-24 w-full resize-y px-3 py-2.5 text-sm"
                    placeholder="Add the details customers or staff should know"
                  />
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <h3 className="font-display text-sm font-semibold text-ink">Product image</h3>
                <div className="mt-3 grid gap-3 sm:grid-cols-[120px_1fr]">
                  <div className="flex h-32 items-center justify-center overflow-hidden rounded-xl border border-border bg-bg sm:h-28">
                    {imagePreviews[0] ? (
                      <img src={imagePreviews[0]} alt="Product preview" className="h-full w-full object-cover" />
                    ) : (
                      <ImagePlus className="h-7 w-7 text-text-muted" />
                    )}
                  </div>
                  <div>
                    <Input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(event) => handleImageChange(event.target.files)}
                      className="h-auto min-h-11 px-2.5 py-2 text-sm text-text-secondary"
                    />
                    <p className="mt-2 text-xs leading-5 text-text-muted">
                      Choose up to 6 images. The first image is the product cover. Existing images stay unchanged when no new files are selected while editing.
                    </p>
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <h3 className="font-display text-sm font-semibold text-ink">Pricing</h3>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="cost-price">Purchase cost (₦)</Label>
                    <Input
                      id="cost-price"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.unit_cost}
                      onChange={(event) => setForm((current) => ({ ...current, unit_cost: Math.max(0, Number(event.target.value) || 0) }))}
                      className="mt-1.5 h-11"
                    />
                    <p className="mt-1.5 text-xs text-text-muted">Used for inventory cost value.</p>
                  </div>
                  <div>
                    <Label htmlFor="selling-price">Selling price (₦)</Label>
                    <Input
                      id="selling-price"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      step="0.01"
                      value={form.selling_price}
                      onChange={(event) => setForm((current) => ({ ...current, selling_price: Math.max(0, Number(event.target.value) || 0) }))}
                      className="mt-1.5 h-11"
                    />
                  </div>
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <h3 className="font-display text-sm font-semibold text-ink">Inventory</h3>
                <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <Label htmlFor="stock-quantity">{editingId ? 'Current stock' : 'Initial stock'}</Label>
                    <Input
                      id="stock-quantity"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={form.quantity_in_stock}
                      onChange={(event) => setForm((current) => ({ ...current, quantity_in_stock: Math.max(0, Number.parseInt(event.target.value || '0', 10)) }))}
                      className="mt-1.5 h-11"
                    />
                  </div>
                  <div>
                    <Label htmlFor="reorder-level">Reorder level</Label>
                    <Input
                      id="reorder-level"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      step="1"
                      value={form.reorder_level}
                      onChange={(event) => setForm((current) => ({ ...current, reorder_level: Math.max(0, Number.parseInt(event.target.value || '0', 10)) }))}
                      className="mt-1.5 h-11"
                    />
                    <p className="mt-1.5 text-xs text-text-muted">Alert when stock reaches this level.</p>
                  </div>
                </div>
              </div>
            </div>

            <DialogFooter className="shrink-0 gap-2.5 border-t border-border bg-bg px-5 py-4 sm:justify-end sm:px-6">
              <Button
                type="button"
                variant="outline"
                className="min-h-11 w-full border-border bg-surface text-ink hover:bg-bg sm:w-auto sm:min-w-28"
                onClick={() => setProductOpen(false)}
                disabled={saving}
              >
                Cancel
              </Button>
              <LoadingButton
                type="submit"
                loading={saving}
                className="dashboard-primary min-h-11 w-full sm:w-auto sm:min-w-36"
              >
                {editingId ? 'Save changes' : 'Add product'}
              </LoadingButton>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(detailItem)} onOpenChange={(open) => !open && setDetailItem(null)}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] max-w-3xl overflow-y-auto p-0 sm:max-h-[90vh]">
          {detailItem && (
            <>
              <DialogHeader className="border-b border-border px-5 py-4 text-left">
                <DialogTitle className="font-display text-xl text-ink">Product details</DialogTitle>
              </DialogHeader>
              <div className="grid gap-5 p-5 md:grid-cols-[220px_1fr]">
                <div className="flex aspect-square items-center justify-center overflow-hidden rounded-xl bg-bg">
                  {detailItem.image ? (
                    <img src={detailItem.image} alt={detailItem.product_name} className="h-full w-full object-cover" />
                  ) : (
                    <Package className="h-12 w-12 text-text-muted" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-2xl font-semibold text-ink">{detailItem.product_name}</h2>
                      <p className="mt-1 text-sm text-text-muted">{detailItem.product_code || detailItem.code || 'No SKU'}</p>
                    </div>
                    <StatusBadge status={stockStatus(detailItem)} />
                  </div>
                  <p className="mt-4 text-sm leading-6 text-text-secondary">
                    {detailItem.description || 'No product description has been added.'}
                  </p>
                  <div className="mt-5 grid grid-cols-2 gap-3">
                    <div className="rounded-lg bg-bg p-3">
                      <p className="text-xs text-text-muted">Selling price</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-ink">{formatMoney(Number(detailItem.selling_price || 0))}</p>
                    </div>
                    <div className="rounded-lg bg-bg p-3">
                      <p className="text-xs text-text-muted">Purchase cost</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-ink">{formatMoney(Number(detailItem.unit_cost ?? detailItem.cost_price ?? 0))}</p>
                    </div>
                    <div className="rounded-lg bg-bg p-3">
                      <p className="text-xs text-text-muted">Available</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-ink">{detailItem.quantity_in_stock} units</p>
                    </div>
                    <div className="rounded-lg bg-bg p-3">
                      <p className="text-xs text-text-muted">Reorder level</p>
                      <p className="mt-1 font-mono text-sm font-semibold text-ink">{detailItem.reorder_level}</p>
                    </div>
                  </div>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Button variant="outline" className="min-h-11" onClick={() => openEdit(detailItem)}>
                      <Edit2 className="mr-2 h-4 w-4" />
                      Edit
                    </Button>
                    <Button className="dashboard-primary min-h-11" onClick={() => { setDetailItem(null); openStock(detailItem) }}>
                      <Plus className="mr-2 h-4 w-4" />
                      Adjust stock
                    </Button>
                  </div>
                </div>
              </div>
              <div className="border-t border-border px-5 py-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-sm font-semibold text-ink">Recent sales</h3>
                  <span className="text-xs text-text-muted">Stock deducted after sale</span>
                </div>
                {sales.filter((sale) => sale.item === detailItem.id || sale.product_name === detailItem.product_name).slice(0, 5).length ? (
                  <div className="mt-3 divide-y divide-border">
                    {sales.filter((sale) => sale.item === detailItem.id || sale.product_name === detailItem.product_name).slice(0, 5).map((sale) => (
                      <div key={sale.id} className="flex items-center justify-between py-3 text-sm">
                        <div>
                          <p className="font-medium text-ink">{formatMoney(Number(sale.total || 0))}</p>
                          <p className="text-xs text-text-muted">{formatDate(sale.sold_at)}</p>
                        </div>
                        <p className="font-mono text-negative">−{Number(sale.quantity || 0)}</p>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 rounded-lg bg-bg px-3 py-4 text-sm text-text-secondary">No recorded sales for this product.</p>
                )}
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={Boolean(stockItem)} onOpenChange={(open) => !open && setStockItem(null)}>
        <DialogContent className="max-w-md">
          {stockItem && (
            <>
              <DialogHeader>
                <DialogTitle className="font-display text-xl text-ink">Adjust stock</DialogTitle>
                <DialogDescription>{stockItem.product_name} · {stockItem.quantity_in_stock} currently available</DialogDescription>
              </DialogHeader>
              <div className="grid grid-cols-3 gap-2">
                {([
                  ['add', 'Add', Plus],
                  ['reduce', 'Reduce', Minus],
                  ['correct', 'Correct', ArrowDownUp],
                ] as const).map(([value, label, Icon]) => (
                  <button
                    key={value}
                    type="button"
                    onClick={() => { setStockMode(value); setStockAmount('') }}
                    className={`min-h-12 rounded-lg border px-2 text-sm font-semibold transition ${stockMode === value ? 'border-blue bg-blue/10 text-blue' : 'border-border bg-surface text-text-secondary'}`}
                  >
                    <Icon className="mx-auto mb-1 h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <Label htmlFor="stock-adjustment">
                  {stockMode === 'correct' ? 'Correct quantity' : 'Quantity'}
                </Label>
                <Input
                  id="stock-adjustment"
                  type="number"
                  inputMode="numeric"
                  min="0"
                  step="1"
                  value={stockAmount}
                  onChange={(event) => setStockAmount(event.target.value)}
                  className="mt-1.5 h-12"
                  placeholder="0"
                />
              </div>
              <div className={`mt-4 rounded-lg border px-4 py-3 ${stockResult < 0 ? 'border-negative/30 bg-negative/5' : 'border-border bg-bg'}`}>
                <p className="text-xs text-text-muted">Resulting quantity</p>
                <p className={`mt-1 font-mono text-xl font-semibold ${stockResult < 0 ? 'text-negative' : 'text-ink'}`}>
                  {stockResult < 0 ? 'Invalid' : stockResult} units
                </p>
                {stockMode === 'reduce' && stockAmountNumber > Number(stockItem.quantity_in_stock || 0) && (
                  <p className="mt-1 text-xs text-negative">Cannot reduce below zero.</p>
                )}
              </div>
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStockItem(null)} className="min-h-11 flex-1">
                  Cancel
                </Button>
                <LoadingButton type="button" loading={stockSaving} onClick={handleStockAdjust} disabled={stockAmount === '' || stockResult < 0} className="dashboard-primary min-h-11 flex-1">
                  Confirm adjustment
                </LoadingButton>
              </DialogFooter>
            </>
          )}
        </DialogContent>
      </Dialog>

      <AlertDialog open={Boolean(deleteItem)} onOpenChange={(open) => !open && setDeleteItem(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete {deleteItem?.product_name}?</AlertDialogTitle>
            <AlertDialogDescription>
              This removes the product and its stored inventory record. This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={(event) => { event.preventDefault(); void handleDelete() }} disabled={deleteSaving} className="bg-negative text-white hover:bg-negative/90">
              {deleteSaving ? 'Deleting...' : 'Delete product'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <Dialog open={importOpen} onOpenChange={setImportOpen}>
        <DialogContent className="max-h-[calc(100dvh-1.5rem)] max-w-2xl overflow-y-auto sm:max-h-[90vh]">
          <DialogHeader>
            <DialogTitle className="font-display text-xl text-ink">Import products</DialogTitle>
            <DialogDescription>Upload screenshots of your WhatsApp Business catalog or a price list, or use a CSV or JSON product list. You can review everything before it is added.</DialogDescription>
          </DialogHeader>

          <div className="rounded-xl border border-border bg-bg p-4">
            <div className="flex items-center gap-2">
              <ImagePlus className="h-4 w-4 text-blue" />
              <h3 className="text-sm font-semibold text-ink">Import from screenshots</h3>
            </div>
            <p className="mt-2 text-xs leading-5 text-text-secondary">
              Open your catalog in WhatsApp Business and take screenshots, or photograph a price list or notebook. Vendari reads the product names and prices for you.
            </p>
            <div className="mt-3">
              <Label htmlFor="catalog-screenshots">Screenshots or photos (up to {MAX_SCREENSHOTS})</Label>
              <Input
                id="catalog-screenshots"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/heic,image/heif,.jpg,.jpeg,.png,.webp,.heic,.heif"
                multiple
                onChange={(event) => {
                  handleScreenshotSelect(event.target.files)
                  event.target.value = ''
                }}
                className="mt-1.5 h-11"
              />
            </div>
            {screenshotFiles.length > 0 && (
              <p className="mt-2 text-xs text-text-muted">
                {screenshotFiles.length} image{screenshotFiles.length === 1 ? '' : 's'} selected: {screenshotFiles.map((file) => file.name).join(', ')}
              </p>
            )}
            {screenshotError && (
              <p role="alert" className="mt-2 text-xs leading-5 text-negative">{screenshotError}</p>
            )}
            <LoadingButton
              type="button"
              onClick={handleScreenshotRead}
              disabled={!screenshotFiles.length}
              loading={screenshotReading}
              className="dashboard-primary mt-3 min-h-11 w-full sm:w-auto"
            >
              Read products from screenshots
            </LoadingButton>
          </div>

          <div className="mt-4 rounded-xl border border-border p-4">
            <h3 className="text-sm font-semibold text-ink">From a file or pasted data</h3>
            <div className="mt-3">
              <Label htmlFor="catalog-file">CSV or JSON file</Label>
              <Input
                id="catalog-file"
                type="file"
                accept=".csv,.json,text/csv,application/json"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void handleCatalogFile(file)
                }}
                className="mt-1.5 h-11"
              />
            </div>
            <Label htmlFor="catalog-data" className="mt-3 block">Or paste product data</Label>
            <textarea
              id="catalog-data"
              value={catalogText}
              onChange={(event) => setCatalogText(event.target.value)}
              className="dashboard-input mt-1.5 min-h-36 w-full px-3 py-2.5 text-sm"
              placeholder={'product_name,category,qty_in_stock,selling_price,unit_cost,description\nPremium Ankara,Textiles,18,18500,9500,Soft premium fabric'}
            />
            <div className="mt-3">
              <Button type="button" variant="outline" onClick={handleCatalogPreview} className="min-h-11 w-full sm:w-auto">
                Preview products
              </Button>
            </div>
          </div>

          {catalogPreview.length > 0 && (
            <div className="mt-4 rounded-xl border border-border p-4">
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-ink">
                  Review {catalogPreview.length} product{catalogPreview.length === 1 ? '' : 's'}
                </h3>
                {previewSource === 'screenshots' && <span className="text-xs text-text-muted">Read from your screenshots</span>}
              </div>
              <p className="mt-1 text-xs leading-5 text-text-secondary">Check each row, fix anything that is wrong, and remove products you do not want. Stock is 0 unless it was visible.</p>
              {catalogPreview.some((item) => item.price_missing) && (
                <p className="mt-2 text-xs leading-5 text-warning">Some products had no visible price. Enter their prices before importing, or they will be saved with a price of 0.</p>
              )}
              <div className="mt-3 grid max-h-80 gap-2 overflow-y-auto">
                {catalogPreview.map((item, index) => (
                  <div key={index} className="rounded-lg border border-border bg-bg p-3">
                    <div className="flex items-start gap-2">
                      {item.image ? (
                        <img src={item.image} alt="" className="mt-5 h-14 w-14 shrink-0 rounded-md object-cover" />
                      ) : null}
                      <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)]">
                        <div>
                          <Label htmlFor={`preview-name-${index}`} className="text-xs">Product name</Label>
                          <Input
                            id={`preview-name-${index}`}
                            value={item.product_name}
                            onChange={(event) => updatePreviewItem(index, { product_name: event.target.value })}
                            className="mt-1 h-10"
                          />
                        </div>
                        <div>
                          <Label htmlFor={`preview-price-${index}`} className="text-xs">Selling price (₦)</Label>
                          <Input
                            id={`preview-price-${index}`}
                            type="number"
                            inputMode="decimal"
                            min="0"
                            step="0.01"
                            value={item.price_missing && item.selling_price === 0 ? '' : String(item.selling_price)}
                            placeholder={item.price_missing ? 'No price seen' : undefined}
                            onChange={(event) => updatePreviewItem(index, { selling_price: Math.max(0, Number(event.target.value) || 0), price_missing: event.target.value === '' })}
                            className="mt-1 h-10"
                          />
                        </div>
                        <div>
                          <Label htmlFor={`preview-qty-${index}`} className="text-xs">In stock</Label>
                          <Input
                            id={`preview-qty-${index}`}
                            type="number"
                            inputMode="numeric"
                            min="0"
                            step="1"
                            value={String(item.qty_in_stock)}
                            onChange={(event) => updatePreviewItem(index, { qty_in_stock: Math.max(0, Math.round(Number(event.target.value) || 0)) })}
                            className="mt-1 h-10"
                          />
                        </div>
                      </div>
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => removePreviewItem(index)}
                        aria-label={`Remove ${item.product_name || 'product'}`}
                        className="mt-5 h-10 w-10 shrink-0 text-text-muted hover:text-negative"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                    {item.description && <p className="mt-2 line-clamp-2 text-xs text-text-muted">{item.description}</p>}
                  </div>
                ))}
              </div>
              <Button type="button" onClick={handleCatalogImport} disabled={!catalogPreview.length || catalogImporting} className="dashboard-primary mt-3 min-h-11 w-full">
                {catalogImporting ? 'Importing...' : `Import ${catalogPreview.length} product${catalogPreview.length === 1 ? '' : 's'}`}
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
