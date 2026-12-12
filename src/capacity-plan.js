// Capacidade em linguagem simples (RF-17): quantos APs cada ambiente pede e se o link comporta. Sem DOM.
// Tudo aqui é ESTIMATIVA a partir das premissas do projeto (`capacityPlan`), editáveis: o programa não conhece o modelo
// de AP nem a operadora. "Pelo menos N APs" é um piso, não um projeto de rede.
import {validAP} from "./project.ts";

/** Valores iniciais estimados. Ajuste pela ficha técnica do AP e pelo contrato do link. */
export const DEFAULT_PLAN = {clientsPerAp: 25, apMbps: 200, linkMbps: null};

export const planOf = project => ({...DEFAULT_PLAN, ...(project.capacityPlan ?? {})});

/** Dispositivos ativos no pico e tráfego de um grupo (mesma conta da tela de Capacidade). */
export function groupDemand(item) {
 const active = Math.ceil(item.count * item.peak / 100);
 return {active, wan: active * item.internet, lan: active * item.intranet};
}

const sumDemand = groups => groups.map(groupDemand).reduce(
 (t, d) => ({active: t.active + d.active, wan: t.wan + d.wan, lan: t.lan + d.lan}), {active: 0, wan: 0, lan: 0});

/** APs que a demanda pede: o maior entre o limite de dispositivos e o de tráfego (internet + intranet passam pelo Wi-Fi). */
export function apsNeeded(demand, plan) {
 if (demand.active <= 0) return 0;
 return Math.max(1, Math.ceil(demand.active / plan.clientsPerAp), Math.ceil((demand.wan + demand.lan) / plan.apMbps));
}

const fmt = n => Number(n).toLocaleString('pt-BR', {maximumFractionDigits: 1});
const aps = n => n + (n === 1 ? ' AP' : ' APs');

/**
 * Lê o projeto e devolve frases prontas.
 * `labels[i]`: nome do ambiente i; `ignoreRoomIndex`: ambiente de exemplo; `margin`: margem de internet (%), opcional.
 */
export function capacityReport(project, {labels = [], ignoreRoomIndex = -1, margin = NaN} = {}) {
 const plan = planOf(project);
 const groups = project.capacity ?? [];
 const linked = new Map();
 const loose = [];
 for (const group of groups) {
  const ok = Number.isInteger(group.room) && group.room !== ignoreRoomIndex && project.rooms[group.room];
  if (ok) linked.set(group.room, [...(linked.get(group.room) ?? []), group]);
  else loose.push(group);
 }

 const rooms = [...linked.entries()].sort((a, b) => a[0] - b[0]).map(([index, list]) => {
  const demand = sumDemand(list);
  const needed = apsNeeded(demand, plan);
  const have = project.rooms[index].ap && validAP(project.rooms[index].ap) ? 1 : 0;
  const label = labels[index] ?? project.rooms[index].name;
  const verdict = have >= needed ? 'ok' : have === 0 ? 'noap' : 'short';
  const text = label + ' precisa de pelo menos ' + aps(needed) + ' para ' + fmt(demand.active) + ' dispositivos no pico. ' +
   (have === 0 ? 'Não há AP cadastrado.' : have >= needed ? 'O AP cadastrado basta pela estimativa.' : 'Há ' + aps(have) + ' cadastrado: faltam ' + aps(needed - have) + '.');
  return {room: index, label, groups: list.length, ...demand, needed, have, verdict, text};
 });

 const all = sumDemand(groups);
 const marginOk = Number.isFinite(margin) && margin >= 0 && margin <= 300;
 const wanWithMargin = all.wan * (marginOk ? 1 + margin / 100 : 1);
 const marginNote = marginOk ? ' (com margem de ' + fmt(margin) + '%)' : '';
 let link;
 if (!groups.length) link = {verdict: 'unknown', text: 'Cadastre os grupos de uso para comparar com o link.'};
 else if (!(plan.linkMbps > 0)) link = {verdict: 'unknown', text: 'Informe o link contratado (Mb/s) para saber se ele comporta a demanda de ' + fmt(wanWithMargin) + ' Mb/s' + marginNote + '.'};
 else if (wanWithMargin <= plan.linkMbps) link = {verdict: 'fits', text: 'O link de ' + fmt(plan.linkMbps) + ' Mb/s comporta a demanda de ' + fmt(wanWithMargin) + ' Mb/s' + marginNote + '.'};
 else link = {verdict: 'exceeds', text: 'O link de ' + fmt(plan.linkMbps) + ' Mb/s não comporta a demanda de ' + fmt(wanWithMargin) + ' Mb/s' + marginNote + ': faltam ' + fmt(wanWithMargin - plan.linkMbps) + ' Mb/s.'};
 link = {...link, wanWithMargin, linkMbps: plan.linkMbps > 0 ? plan.linkMbps : null};

 const unlinked = loose.length ? {groups: loose.length, ...sumDemand(loose),
  text: (loose.length === 1 ? '1 grupo não está ligado a um ambiente: fica' : loose.length + ' grupos não estão ligados a um ambiente: ficam') + ' fora da conta de APs por ambiente, mas entra' + (loose.length === 1 ? '' : 'm') + ' na do link.'} : null;

 return {plan, rooms, unlinked, link, needed: rooms.reduce((n, r) => n + r.needed, 0), have: rooms.reduce((n, r) => n + r.have, 0)};
}
