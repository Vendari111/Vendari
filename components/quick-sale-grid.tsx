'use client'

import React, { useState, useEffect } from 'react'
import { QuantityStepper } from '@/components/quantity-stepper'
import { getTopProducts, addSale } from '@/app/actions/business'
import { toast } from 'sonner'
import { AlertCircle, Package, TrendingUp } from 'lucide-react'
import { Skeleton } from '@/components/ui/skeleton'

type TopProduct = {
	id: string | number
	product_name: string
	selling_price?: number | string | null
	quantity_in_stock: number
}

interface QuickSaleGridProps {
	businessId: string
	onSaleAdded?: () => void
}

export function QuickSaleGrid({ businessId, onSaleAdded }: QuickSaleGridProps) {
	const [products, setProducts] = useState<TopProduct[]>([])
	const [loading, setLoading] = useState(true)
	const [loadError, setLoadError] = useState('')
	const [selectedProductId, setSelectedProductId] = useState<string | null>(null)
	const [processingId, setProcessingId] = useState<string | null>(null)

	useEffect(() => {
		let active = true
		setLoading(true)
		setLoadError('')
		getTopProducts(businessId, 20).then((result) => {
			if (!active) return
			if (result.success) setProducts(result.data)
			else setLoadError('error' in result && typeof result.error === 'string' ? result.error : 'Failed to load top products.')
		}).catch((error: unknown) => {
			if (!active) return
			setLoadError(error instanceof Error ? error.message : 'Failed to load top products.')
		}).finally(() => {
			if (active) setLoading(false)
		})
		return () => { active = false }
	}, [businessId])

	const handleProductTap = (productId: string) => {
		setSelectedProductId(selectedProductId === productId ? null : productId)
	}

	const handleConfirmSale = async (quantity: number) => {
		const product = products.find((p) => String(p.id) === selectedProductId)
		if (!product) return

		setProcessingId(selectedProductId)
		try {
			const result = await addSale(businessId, {
				item: product.id,
				quantity,
				payment_method: 'cash',
			})

			if (result.success) {
				toast.success(`Sale recorded: ${quantity} × ${product.product_name}`)
				setSelectedProductId(null)
				onSaleAdded?.()
			} else {
				toast.error(result.error || 'Failed to record sale')
			}
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Error recording sale')
		} finally {
			setProcessingId(null)
		}
	}

	const handleCancel = () => {
		setSelectedProductId(null)
	}

	if (loading) {
		return (
			<section aria-label="Quick sale" className="mt-4 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
				<div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue" /><h2 className="font-display text-base font-semibold text-ink">Quick sale</h2></div>
				<div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-28 rounded-xl" />)}</div>
			</section>
		)
	}

	if (loadError) {
		return (
			<section aria-label="Quick sale" className="mt-4 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
				<div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue" /><h2 className="font-display text-base font-semibold text-ink">Quick sale</h2></div>
				<p role="alert" className="mt-4 flex items-start gap-2 rounded-xl border border-negative/20 bg-negative/5 p-3 text-sm text-negative"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />{loadError}</p>
			</section>
		)
	}

	if (products.length === 0) return null

	return (
		<section aria-label="Quick sale" className="mt-4 rounded-2xl border border-border/90 bg-surface p-4 shadow-[var(--shadow-card)] sm:p-5">
			<div className="flex items-center justify-between gap-3">
				<div><div className="flex items-center gap-2"><TrendingUp className="h-4 w-4 text-blue" /><h2 className="font-display text-base font-semibold text-ink">Quick sale</h2></div><p className="mt-1 text-xs text-text-muted">Popular products · confirm quantity to record immediately</p></div>
				<span className="hidden items-center gap-1 text-[11px] font-medium text-text-muted sm:flex"><Package className="h-3.5 w-3.5" />Stock updates on record</span>
			</div>
			<div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 sm:gap-3 lg:grid-cols-4">
					{products.map((product) => (
						<div key={product.id} className="min-w-0">
							<button
								type="button"
								onClick={() => handleProductTap(String(product.id))}
								disabled={product.quantity_in_stock <= 0}
								className={`flex min-h-28 w-full min-w-0 flex-col items-start justify-between rounded-xl border p-3 text-left transition-colors sm:min-h-32 sm:p-4 ${selectedProductId === String(product.id) ? 'border-blue bg-blue/[0.05] ring-1 ring-blue/20' : 'border-border bg-surface hover:border-blue/30 hover:bg-blue/[0.02]'} disabled:cursor-not-allowed disabled:opacity-50`}
								title={product.product_name}
							>
								<span className="line-clamp-2 w-full text-sm font-semibold leading-5 text-ink">{product.product_name}</span>
								<span className="mt-3 font-mono text-sm font-semibold text-ink">₦{Number(product.selling_price || 0).toLocaleString()}</span>
								<span className="mt-1 text-[11px] text-text-muted">{product.quantity_in_stock} in stock</span>
							</button>

							{selectedProductId === String(product.id) && (
								<div className="mt-2">
									<QuantityStepper
										initialQuantity={1}
										maxQuantity={product.quantity_in_stock}
										onConfirm={handleConfirmSale}
										onCancel={handleCancel}
										confirmLabel="Record Sale"
										isLoading={processingId === String(product.id)}
									/>
								</div>
							)}
						</div>
					))}
				</div>
		</section>
	)
}
