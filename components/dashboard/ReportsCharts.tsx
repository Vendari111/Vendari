'use client'

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

type RevenueExpensePoint = {
  date: string
  revenue: number
  expenses: number
}

type ExpensePoint = {
  category: string
  amount: number
}

const formatCurrency = (value: number) => new Intl.NumberFormat('en-NG', {
  style: 'currency',
  currency: 'NGN',
  maximumFractionDigits: 0,
}).format(Number.isFinite(value) ? value : 0)

const tooltipStyle = {
  backgroundColor: '#111827',
  border: '1px solid #334155',
  borderRadius: 12,
}

export function RevenueExpensesChart({ data }: { data: RevenueExpensePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="date" stroke="#94a3b8" />
        <YAxis stroke="#94a3b8" />
        <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={tooltipStyle} labelStyle={{ color: '#fff' }} />
        <Legend />
        <Line type="monotone" dataKey="revenue" stroke="#34d399" strokeWidth={3} dot={{ r: 3 }} />
        <Line type="monotone" dataKey="expenses" stroke="#f87171" strokeWidth={3} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export function ExpenseBreakdownChart({ data }: { data: ExpensePoint[] }) {
  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
        <XAxis dataKey="category" stroke="#94a3b8" angle={-30} textAnchor="end" height={70} />
        <YAxis stroke="#94a3b8" />
        <Tooltip formatter={(value: number) => formatCurrency(value)} contentStyle={tooltipStyle} labelStyle={{ color: '#fff' }} />
        <Bar dataKey="amount" fill="#fbbf24" radius={[8, 8, 0, 0]} />
      </BarChart>
    </ResponsiveContainer>
  )
}
