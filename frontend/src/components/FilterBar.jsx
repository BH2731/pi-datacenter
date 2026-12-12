import { useEffect, useState } from 'react'
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react'
import { useMonitor } from '../context/MonitorContext'
import { contarAvancados, FAIXAS, FILTROS_PADRAO, PERIODOS } from '../lib/filtros'
import { dataBr, fmt, plural } from '../lib/format'
import { t } from '../i18n'
import { usePopover } from './Popover'

const HORAS = Array.from({ length: 24 }, (_, h) => h)
const CAMPOS_AVANCADOS = ['horaInicio', 'horaFim', 'somenteInconsistencias', ...FAIXAS.flatMap(([min, max]) => [min, max])]

/** Seleção múltipla em menu suspenso (zonas, turnos, status). */
function MultiSelect({ rotulo, opcoes, selecionados, onChange }) {
  const { aberto, setAberto, ref } = usePopover()
  const resumo = !selecionados.length
    ? t('Todos')
    : selecionados.length === 1
      ? opcoes.find((o) => o.id === selecionados[0])?.rotulo
      : t('{n} selecionados', { n: selecionados.length })
  const alternar = (id) => onChange(selecionados.includes(id) ? selecionados.filter((s) => s !== id) : [...selecionados, id])

  return (
    <div className="dropdown" ref={ref}>
      <button className={`filter-btn ${selecionados.length ? 'is-active' : ''}`} onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        <span>{rotulo}:</span> <b>{resumo}</b> <ChevronDown size={15} />
      </button>
      {aberto && (
        <div className="dropdown-menu" role="listbox" aria-multiselectable="true">
          {opcoes.map((o) => (
            <label key={o.id} className="check-row">
              <input type="checkbox" checked={selecionados.includes(o.id)} onChange={() => alternar(o.id)} />
              {o.tom && <i className={`dot dot-${o.tom}`} />}
              <span>{o.rotulo}</span>
            </label>
          ))}
          <div className="dropdown-footer">
            <button className="link-btn" onClick={() => onChange(opcoes.map((o) => o.id))}>{t('Marcar todos')}</button>
            <button className="link-btn" onClick={() => onChange([])}>{t('Limpar')}</button>
          </div>
        </div>
      )}
    </div>
  )
}

/** Período: atalhos em lista e intervalo personalizado no rodapé. */
function PeriodSelect({ filtros, periodoDados, params, onChange }) {
  const { aberto, setAberto, ref } = usePopover()
  const atual = PERIODOS.find((p) => p.valor === filtros.periodo)
  const intervalo = params ? `${dataBr(params.dataInicio)} – ${dataBr(params.dataFim)}` : ''
  return (
    <div className="dropdown" ref={ref}>
      <button className="filter-btn is-period" onClick={() => setAberto(!aberto)} aria-expanded={aberto}>
        <span>{t('Período')}:</span> <b>{atual?.valor === 'custom' ? intervalo : t(atual?.rotulo || '')}</b> <ChevronDown size={15} />
      </button>
      {aberto && (
        <div className="dropdown-menu period-menu">
          {PERIODOS.filter((p) => p.valor !== 'custom').map((p) => (
            <button key={p.valor} className={`menu-row ${filtros.periodo === p.valor ? 'is-selected' : ''}`} onClick={() => { onChange({ periodo: p.valor }); setAberto(false) }}>
              <span>{t(p.rotulo)}</span>{filtros.periodo === p.valor && <Check size={16} strokeWidth={3} />}
            </button>
          ))}
          <div className="period-custom">
            <span>{t('Intervalo personalizado')}</span>
            <div>
              <input type="date" aria-label={t('Data inicial')} min={periodoDados?.inicio} max={periodoDados?.fim} value={filtros.periodo === 'custom' ? filtros.dataInicio : params?.dataInicio || ''} onChange={(e) => onChange({ periodo: 'custom', dataInicio: e.target.value, dataFim: filtros.dataFim || params?.dataFim })} />
              <span>{t('até')}</span>
              <input type="date" aria-label={t('Data final')} min={periodoDados?.inicio} max={periodoDados?.fim} value={filtros.periodo === 'custom' ? filtros.dataFim : params?.dataFim || ''} onChange={(e) => onChange({ periodo: 'custom', dataFim: e.target.value, dataInicio: filtros.dataInicio || params?.dataInicio })} />
            </div>
            {periodoDados && <small>{t('Dados disponíveis de {a} a {b}.', { a: dataBr(periodoDados.inicio), b: dataBr(periodoDados.fim) })}</small>}
          </div>
        </div>
      )}
    </div>
  )
}

/** Painel "Mais filtros": faixa de horário, faixas numéricas e inconsistências. Aplica ao clicar. */
function AdvancedFilters({ filtros, onApply, onClose }) {
  const [rascunho, setRascunho] = useState(filtros)
  useEffect(() => setRascunho(filtros), [filtros])
  const set = (campo) => (e) => setRascunho({ ...rascunho, [campo]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const limpar = () => {
    const vazio = Object.fromEntries(CAMPOS_AVANCADOS.map((c) => [c, FILTROS_PADRAO[c]]))
    setRascunho({ ...rascunho, ...vazio })
    onApply(vazio)
  }

  return (
    <form className="advanced" onSubmit={(e) => { e.preventDefault(); onApply(rascunho); onClose() }}>
      <div className="advanced-grid">
        <fieldset>
          <legend>{t('Faixa de horário')}</legend>
          <div className="range-row">
            <select value={rascunho.horaInicio} onChange={set('horaInicio')} aria-label={t('Hora inicial')}>
              <option value="">{t('De')}</option>
              {HORAS.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}h</option>)}
            </select>
            <span>{t('até')}</span>
            <select value={rascunho.horaFim} onChange={set('horaFim')} aria-label={t('Hora final')}>
              <option value="">{t('Até')}</option>
              {HORAS.map((h) => <option key={h} value={h}>{String(h).padStart(2, '0')}h59</option>)}
            </select>
          </div>
          <small>{t('Ex.: 22h até 05h59 pega a madrugada.')}</small>
        </fieldset>
        {FAIXAS.map(([min, max, rotulo, unidade]) => (
          <fieldset key={min}>
            <legend>{t(rotulo)} <span>({unidade})</span></legend>
            <div className="range-row">
              <input type="number" step="any" inputMode="decimal" placeholder={t('Mín.')} value={rascunho[min]} onChange={set(min)} aria-label={`${t(rotulo)} ${t('mínimo')}`} />
              <span>{t('a')}</span>
              <input type="number" step="any" inputMode="decimal" placeholder={t('Máx.')} value={rascunho[max]} onChange={set(max)} aria-label={`${t(rotulo)} ${t('máximo')}`} />
            </div>
          </fieldset>
        ))}
        <fieldset className="check-field">
          <legend>{t('Qualidade dos dados')}</legend>
          <label className="check-row">
            <input type="checkbox" checked={rascunho.somenteInconsistencias} onChange={set('somenteInconsistencias')} />
            <span>{t('Somente leituras inconsistentes')}</span>
          </label>
          <small>{t('GPUs + refrigeração acima do total, ou água reaproveitada acima da consumida.')}</small>
        </fieldset>
      </div>
      <div className="advanced-actions">
        <button type="button" className="secondary-btn" onClick={limpar}>{t('Limpar estes filtros')}</button>
        <button className="primary-btn">{t('Aplicar filtros')}</button>
      </div>
    </form>
  )
}

/** Chips com cada filtro ativo, removíveis um a um. */
function chipsAtivos(filtros, catalogo) {
  const chips = []
  const nomes = (lista, ids) => ids.map((id) => lista.find((i) => i.id === id)?.rotulo).filter(Boolean).join(', ')
  if (filtros.zonas.length) chips.push({ chave: 'zonas', texto: `${t('Zona')}: ${nomes(catalogo.zonas, filtros.zonas)}`, limpar: { zonas: [] } })
  if (filtros.turnos.length) chips.push({ chave: 'turnos', texto: `${t('Turno')}: ${nomes(catalogo.turnos, filtros.turnos)}`, limpar: { turnos: [] } })
  if (filtros.status.length) chips.push({ chave: 'status', texto: `${t('Status')}: ${nomes(catalogo.status, filtros.status)}`, limpar: { status: [] } })
  if (filtros.horaInicio !== '' || filtros.horaFim !== '') {
    const de = filtros.horaInicio === '' ? '00h' : `${String(filtros.horaInicio).padStart(2, '0')}h`
    const ate = filtros.horaFim === '' ? '23h59' : `${String(filtros.horaFim).padStart(2, '0')}h59`
    chips.push({ chave: 'hora', texto: t('Horário: {de} a {ate}', { de, ate }), limpar: { horaInicio: '', horaFim: '' } })
  }
  for (const [min, max, rotulo, unidade] of FAIXAS) {
    const a = filtros[min]
    const b = filtros[max]
    if (a === '' && b === '') continue
    const texto = a !== '' && b !== '' ? `${fmt(Number(a), 0)} ${t('a')} ${fmt(Number(b), 0)}` : a !== '' ? `≥ ${fmt(Number(a), 0)}` : `≤ ${fmt(Number(b), 0)}`
    chips.push({ chave: min, texto: `${t(rotulo)}: ${texto} ${unidade}`, limpar: { [min]: '', [max]: '' } })
  }
  if (filtros.somenteInconsistencias) chips.push({ chave: 'inc', texto: t('Somente inconsistências'), limpar: { somenteInconsistencias: false } })
  return chips
}

export default function FilterBar({ contagem }) {
  const { catalogo, filtros, filtrosPadrao, params, periodoDados, alterarFiltros, limparFiltros, carregando } = useMonitor()
  const [avancado, setAvancado] = useState(false)
  if (!catalogo) return null
  const nAvancados = contarAvancados(filtros)
  const chips = chipsAtivos(filtros, catalogo)
  const alterado = chips.length > 0 || filtros.periodo !== filtrosPadrao.periodo

  return (
    <section className="filter-bar" aria-label={t('Filtros')}>
      <div className="filter-row">
        <PeriodSelect filtros={filtros} periodoDados={periodoDados} params={params} onChange={alterarFiltros} />
        <MultiSelect rotulo={t('Zona')} opcoes={catalogo.zonas} selecionados={filtros.zonas} onChange={(zonas) => alterarFiltros({ zonas })} />
        <MultiSelect rotulo={t('Turno')} opcoes={catalogo.turnos} selecionados={filtros.turnos} onChange={(turnos) => alterarFiltros({ turnos })} />
        <MultiSelect rotulo={t('Status')} opcoes={catalogo.status} selecionados={filtros.status} onChange={(status) => alterarFiltros({ status })} />
        <button className={`filter-btn ${nAvancados ? 'is-active' : ''} ${avancado ? 'is-open' : ''}`} onClick={() => setAvancado(!avancado)} aria-expanded={avancado}>
          <SlidersHorizontal size={15} /> <b>{t('Mais filtros')}</b>{nAvancados > 0 && <em>{nAvancados}</em>}
        </button>
        {alterado && <button className="link-btn" onClick={limparFiltros}>{t('Limpar tudo')}</button>}
        {contagem != null && (
          <span className={`filter-count ${carregando ? 'is-loading' : ''}`}>
            {carregando ? t('Atualizando…') : contagem}
          </span>
        )}
      </div>

      {avancado && <AdvancedFilters filtros={filtros} onApply={alterarFiltros} onClose={() => setAvancado(false)} />}

      {chips.length > 0 && (
        <div className="chip-row">
          {chips.map((c) => (
            <span key={c.chave} className="chip">
              {c.texto}
              <button onClick={() => alterarFiltros(c.limpar)} aria-label={`${t('Remover filtro')} ${c.texto}`}><X size={13} /></button>
            </span>
          ))}
        </div>
      )}
    </section>
  )
}

export const textoContagem = (n) => plural(n, 'medição', 'medições')
