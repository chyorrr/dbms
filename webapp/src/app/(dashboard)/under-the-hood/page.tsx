'use client'

import { useEffect, useState } from 'react'
import { useApi } from '@/lib/useApi'
import PageHeader from '@/components/PageHeader'
import SqlPeek from '@/components/SqlPeek'
import { ErrorState } from '@/components/States'
import Hero from './_components/Hero'
import SchemaMap from './_components/SchemaMap'
import QueryLab from './_components/QueryLab'
import TriggerPlayground from './_components/TriggerPlayground'
import ObjectsSection from './_components/ObjectsSection'
import Normalization from './_components/Normalization'
import SectionTitle from './_components/SectionTitle'

const SECTIONS = [
  { id: 'schema', label: 'Schema' },
  { id: 'lab', label: 'Query Lab' },
  { id: 'triggers', label: 'Triggers' },
  { id: 'objects', label: 'Views & Functions' },
  { id: 'bcnf', label: 'BCNF' },
]

export default function UnderTheHoodPage() {
  const { data, error, loading, reload, queries } = useApi<any>('/api/db/overview')
  const [active, setActive] = useState('schema')

  useEffect(() => {
    const obs = new IntersectionObserver(
      entries => entries.forEach(e => e.isIntersecting && setActive(e.target.id)),
      { rootMargin: '-30% 0px -60% 0px' }
    )
    SECTIONS.forEach(s => { const el = document.getElementById(s.id); if (el) obs.observe(el) })
    return () => obs.disconnect()
  }, [data])

  const c = data?.counts

  return (
    <div>
      <PageHeader
        eyebrow="DBMS project · how it works"
        title="Under the"
        highlight="hood"
        subtitle="The real PostgreSQL database behind every screen — its schema, constraints, views, triggers and functions, inspected live. Run the queries yourself."
        actions={<SqlPeek queries={queries} label="Catalog SQL" />}
      />

      {error ? <ErrorState message={error} onRetry={reload} /> : <Hero counts={c} loading={loading && !data} />}

      <nav className="sticky top-[58px] lg:top-0 z-30 -mx-4 sm:-mx-6 lg:-mx-10 px-4 sm:px-6 lg:px-10 py-3 my-8 bg-cream/90 backdrop-blur border-y-2 border-ink">
        <div className="max-w-7xl mx-auto flex gap-2 overflow-x-auto no-scrollbar">
          {SECTIONS.map((s, i) => (
            <a key={s.id} href={`#${s.id}`} className={`btn btn-sm shrink-0 ${active === s.id ? 'btn-primary' : 'btn-ghost'}`}>
              <span className="font-mono opacity-60">0{i + 1}</span>{s.label}
            </a>
          ))}
        </div>
      </nav>

      <div className="space-y-16">
        <section>
          <SectionTitle
            id="schema" num="01" title="Schema map" highlight="16 core tables, 4 areas, every key visible"
            subtitle={c ? <>{c.primary_keys} primary keys, {c.foreign_keys} foreign keys, {c.unique_keys} unique and {c.check_constraints} CHECK constraints — the ER diagram, as it actually exists in PostgreSQL.</> : 'Loading the catalog…'}
          />
          <SchemaMap overview={data} loading={loading && !data} />
        </section>

        <section>
          <SectionTitle
            id="lab" num="02" title="Query lab" highlight="Ask the database real questions"
            subtitle="Twelve curated queries covering joins, aggregation, subqueries, set operations, CTEs and window functions. Each one answers a business question from the app."
          />
          <QueryLab />
        </section>

        <section>
          <SectionTitle
            id="triggers" num="03" title="Trigger playground" highlight="Watch PostgreSQL react"
            subtitle="Both demos run inside a transaction that is rolled back, so you can click as much as you like."
          />
          <TriggerPlayground overview={data} />
        </section>

        <section>
          <SectionTitle
            id="objects" num="04" title="Views, functions & indexes" highlight="Logic that lives in the database"
            subtitle="Definitions are pulled with pg_get_viewdef() and pg_get_functiondef() — click any to read the source."
          />
          <ObjectsSection overview={data} />
        </section>

        <section>
          <SectionTitle
            id="bcnf" num="05" title="Normalization" highlight="Why this schema is in BCNF"
            subtitle="Each functional dependency's left side is a candidate key, so there are no insert, update or delete anomalies."
          />
          <Normalization />
        </section>
      </div>
    </div>
  )
}
