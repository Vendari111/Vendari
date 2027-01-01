'use client'

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type SalesPoint = {
  label: string
  amount: number
}

const currency = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 })
const compactCurrency = new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  notation: 'compact',
  maximumFractionDigits: 1,
})

export function SalesTrendChart({ data, tickInterval }: { data: SalesPoint[]; tickInterval: number }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={data} margin={{ top: 8, right: 4, bottom: 0, left: -18 }}>
        <defs>
          <linearGradient id="dashboard-sales-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4683EC" stopOpacity={0.2} />
            <stop offset="100%" stopColor="#4683EC" stopOpacity={0.015} />
          </linearGradient>
        </defs>
        <CartesianGrid stroke="#E3E8F1" strokeDasharray="3 5" vertical={false} />
        <XAxis dataKey="label" axisLine={false} tickLine={false} interval={tickInterval} minTickGap={14} tick={{ fill: '#8792A2', fontSize: 10 }} />
        <YAxis axisLine={false} tickLine={false} width={56} tick={{ fill: '#8792A2', fontSize: 10 }} tickFormatter={(value: number) => compactCurrency.format(value)} />
        <Tooltip
          contentStyle={{ border: '1px solid #E3E8F1', borderRadius: 12, boxShadow: '0 8px 28px rgb(6 18 43 / 10%)', fontSize: 12 }}
          labelStyle={{ color: '#4B5768', marginBottom: 4 }}
          formatter={(value) => [currency.format(Number(value) || 0), 'Sales']}
        />
        <Area type="monotone" dataKey="amount" stroke="#4683EC" strokeWidth={2.5} fill="url(#dashboard-sales-fill)" activeDot={{ r: 4, strokeWidth: 0 }} />
      </AreaChart>
    </ResponsiveContainer>
  )
}
