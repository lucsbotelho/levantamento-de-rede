export const steps = [
 ['ab','Parede A → B','Escolha um canto como A. Meça a primeira parede até o canto B.'],
 ['bc','Parede B → C','Continue no mesmo sentido até o próximo canto, C.'],
 ['cd','Parede C → D','Meça a parede até o canto D.'],
 ['da','Parede D → A','Meça a última parede até voltar ao ponto inicial.'],
 ['ac','Diagonal A → C (opcional)','Opcional: o app calcula a diagonal sozinho quando as paredes opostas são iguais. Meça só se o ambiente não for retangular.'],
 ['offset','Distância do canto A até a porta (opcional)','Opcional: na parede A–B, meça do canto A até a borda da porta mais próxima. Se não souber, pule: o app desenha a porta no meio da parede.'],
 ['door','Largura da porta','Na parede A–B, meça a abertura entre as duas bordas da porta.'],
 ['height','Altura do forro','Meça do piso acabado até a face inferior do forro.'],
 ['doorHeight','Altura da porta','Na parede A–B, meça do piso acabado até a borda de cima da porta (o topo do vão).']
] as const;

export const featureNames={corredor:'Corredor',parede:'Parede',espaco:'Espaço aberto',porta:'Porta de outro ambiente'};

export type MeasurementKey = typeof steps[number][0];

/** RF-08: paredes que podem ter outras aberturas, na ordem do contorno A→B→C→D. */
export const openingWalls = [['ab','Parede A → B'],['bc','Parede B → C'],['cd','Parede C → D'],['da','Parede D → A']] as const;
export type OpeningWall = typeof openingWalls[number][0];
type Metre = {metres: number; method: 'trena'};
/** Outra porta ou abertura (além da porta do corredor, que segue nas cotas `offset`, `door` e `doorHeight`). */
export interface Opening { wall: OpeningWall; offset: Metre; width: Metre; height: Metre }
/** Limite de aberturas extras por ambiente (protege o JSON importado). */
export const MAX_OPENINGS = 20;
export type Measurements = Partial<Record<MeasurementKey, {metres: number; method: 'trena'} | null>>;
/**
 * Um ambiente encaixado no corredor.
 * - `room`: índice em `rooms`.
 * - `side`: -1 = lado de cima na vista de cima, 1 = lado de baixo.
 * - `at`: metros do início do corredor até o centro da porta A–B do ambiente.
 *   `null` enquanto o usuário não informou.
 */
export interface CorridorRoom { room: number; side: -1 | 1; at: number | null }

/**
 * O corredor é o objeto principal do pavimento. Os ambientes ficam nos dois lados,
 * com a porta A–B voltada para ele. Ambientes do mesmo lado ficam lado a lado.
 * `width` é a largura entre as paredes e `height`, o pé-direito. Ambos `null` até serem informados.
 */
export interface Corridor { name?: string; width: number | null; height: number | null; rooms: CorridorRoom[] }

export interface SurveyProject {
 version: 1;
 rooms: Array<{name: string; measurements: Measurements; openings?: Opening[]; notes?: string; ap?: unknown}>;
 distances?: unknown[];
 /** Tolerância das cotas de encaixe (porta na parede, porta no pé-direito), em metros. Padrão: `DEFAULT_TOLERANCE`. */
 tolerance?: number;
 /** Modelo antigo (um par de ambientes de frente). Arquivos novos usam `corridor`. */
 layout?: unknown;
 /** Modelo anterior (um único corredor). Lido e convertido para `corridors` por `upgradeProject`. */
 corridor?: Corridor;
 /** Corredores do projeto. Um ambiente pertence a no máximo um deles. */
 corridors?: Corridor[];
 capacity?: unknown[];
 /** Premissas da conta de APs e do link (RF-17). Estimativas editáveis; ausente = valores iniciais. */
 capacityPlan?: {clientsPerAp?: number; apMbps?: number; linkMbps?: number | null};
}

export function parseProject(raw: string): SurveyProject {
 const value: unknown = JSON.parse(raw);
 if (!valid(value)) throw new Error('Arquivo inválido ou versão incompatível.');
 return value;
}

export function serializeProject(project: SurveyProject): string {
 return JSON.stringify(project,null,2);
}

export function valid(project: any): project is SurveyProject {
 return project?.version === 1 && Array.isArray(project.rooms) && project.rooms.length > 0 &&
 (project.capacity===undefined || Array.isArray(project.capacity) && project.capacity.every((item: any)=>validCapacity(item) && (item.room===undefined || Number.isInteger(item.room) && item.room>=0 && item.room<project.rooms.length))) &&
 (project.capacityPlan===undefined || validCapacityPlan(project.capacityPlan)) &&
 (project.layout===undefined || validLayout(project.layout,project.rooms.length)) &&
 (project.corridor===undefined || validCorridor(project.corridor,project.rooms.length)) &&
 (project.tolerance===undefined || Number.isFinite(project.tolerance) && project.tolerance>=0 && project.tolerance<=MAX_TOLERANCE) &&
 (project.corridors===undefined || validCorridors(project.corridors,project.rooms.length)) &&
 (project.distances === undefined || Array.isArray(project.distances) &&
  project.distances.every((item: unknown)=>validDistance(item,project.rooms.length))) &&
 project.rooms.every((room: any) => (room?.ap===undefined || validAP(room.ap)) && typeof room?.name === 'string' && room.name.trim() &&
 (room.notes===undefined || typeof room.notes==='string' && room.notes.length<=1000) &&
 (room.openings===undefined || Array.isArray(room.openings) && room.openings.length<=MAX_OPENINGS && room.openings.every(validOpening)) &&
 steps.every(([key]) => {
  const m = room.measurements?.[key];
  return m === null || m === undefined ||
   (Number.isFinite(m.metres) && m.metres <= 1000 && (key === 'offset' ? m.metres >= 0 : m.metres > 0) && m.method === 'trena');
 }) && room.measurements && typeof room.measurements === 'object' && !Array.isArray(room.measurements));
}

/** Estado de uma cota digitada: o que foi lido, o que está errado e se ainda dá para salvar. */
export interface EntryReview {
 /** Metros lidos, ou `null` se o texto não é uma medida. */
 metres: number | null;
 /** Texto não entendido (vazio se o campo está em branco). */
 problem: string;
 /** Conflito com as cotas já salvas (vazio se compatível). */
 conflict: string;
}

export function reviewEntry(raw: string, key: MeasurementKey, m: Measurements, tolerance = DEFAULT_TOLERANCE, unit: Unit = 'm'): EntryReview {
 const text = raw.trim();
 const metres = previewMeasurement(text, key, unit);
 if (metres === null) return {metres, problem: text ? 'Informe uma medida válida, como ' + (unit === 'cm' ? '325 ou 3,25 m' : '3,25 ou 325 cm') + '.' : '', conflict: ''};
 return {metres, problem: '', conflict: measurementError({...m, [key]: {metres}}, key, tolerance) || sizeWarning(raw, key, metres, unit)};
}

/**
 * Teto do que é plausível, em metros, por cota. Acima disso quase sempre faltou a unidade (414 em vez de 414 cm).
 * Não adivinha: só avisa, e a pessoa decide ("Salvar mesmo assim" continua valendo).
 */
export const PLAUSIBLE_MAX: Record<string, number> = {ab: 60, bc: 60, cd: 60, da: 60, ac: 85, offset: 60, door: 10, height: 15, doorHeight: 15};

export function sizeWarning(raw: string, key: string, metres: number, unit: Unit = 'm'): string {
 const max = PLAUSIBLE_MAX[key];
 if (max === undefined || metres <= max) return '';
 const label = (steps.find(([k]) => k === key)?.[1] ?? 'esta cota').toLowerCase();
 const shown = metres.toLocaleString('pt-BR', {maximumFractionDigits: 2});
 const bare = /^[\d.,\s]+$/.test(raw.trim());
 const asCm = unit === 'm' && Number.isInteger(metres) ? ' Se foi em centímetros, escreva ' + metres + ' cm ou mude a unidade para centímetros.' : '';
 return shown + ' m é muito para ' + label + '.' + (bare ? ' Número sem unidade vale ' + (unit === 'cm' ? 'centímetros' : 'metros') + ' (unidade escolhida).' : '') + asCm;
}

/** Por que um arquivo foi recusado, em palavras (o aviso genérico "versão incompatível" escondia a causa). */
export function explainInvalid(raw: string): string {
 let data: any;
 try { data = JSON.parse(raw); } catch { return 'O arquivo não é um JSON válido.'; }
 if (data?.version !== 1) return 'A versão do arquivo é ' + (data?.version ?? 'desconhecida') + ' e este app lê a versão 1.';
 if (!Array.isArray(data.rooms) || !data.rooms.length) return 'O arquivo não tem ambientes.';
 const big = data.rooms.find((room: any) => steps.some(([key]) => (room?.measurements?.[key]?.metres ?? 0) > (PLAUSIBLE_MAX[key] ?? 1000)));
 const corridorBig = (data.corridors ?? []).some((c: any) => c?.width > 200 || c?.height > 30 || (c?.rooms ?? []).some((e: any) => Math.abs(e?.at) > 200));
 if (corridorBig || big) return 'Há medidas grandes demais' + (big ? ' (em "' + big.name + '")' : ' no corredor') + ': parecem centímetros gravados como metros (414 em vez de 4,14). Corrija as unidades e importe de novo.';
 return 'O arquivo tem dados fora do formato esperado (versão 1).';
}

/**
 * A cota pode ser gravada? `explicit` é o botão "Salvar mesmo assim": aceita um conflito, mas nunca um texto
 * que não é medida. Sem ele, só se não houver conflito.
 */
export function canSave(review: EntryReview, explicit: boolean) {
 return review.metres !== null && (explicit || !review.conflict);
}

export function validDistance(item: any,count: number) {
 return Boolean(item && [item.from,item.to].every(index=>Number.isInteger(index) && index>=0 && index<count) &&
  item.from!==item.to && [item.start,item.end].every(point=>typeof point==='string' && point.trim() && point.length<=120) &&
  ['reta','percurso'].includes(item.kind) && Number.isFinite(item.metres) && item.metres>0 && item.metres<=1000);
}

export function validAP(ap: any) {
 const between=(value: number,min: number,max: number)=>Number.isFinite(value)&&value>=min&&value<=max;
 return Boolean(ap && typeof ap.name==='string' && ap.name.trim() && ap.name.length<=120 &&
  between(ap.frequency,2.4,7.125) && between(ap.eirp,-30,60) && between(ap.target,-110,-20) &&
  between(ap.loss,0,80) && between(ap.x,0,1) && between(ap.y,0,1));
}

/** 2 cm: a folga normal de uma trena e de um batente. */
export const DEFAULT_TOLERANCE = 0.02;
/** Maior tolerância aceita (10 cm); acima disso deixa de ser folga e passa a esconder erro. */
export const MAX_TOLERANCE = 0.1;

/** Tolerância do projeto, em metros. */
export function toleranceOf(project: {tolerance?: number}) {
 return project.tolerance ?? DEFAULT_TOLERANCE;
}

/**
 * Erro de uma cota em relação às já salvas, ou `''` se está compatível.
 *
 * `tolerance` (metros) dá folga **só** às cotas de encaixe: a porta dentro da parede A–B e a altura da porta
 * dentro do pé-direito. Para as paredes e a diagonal vale sempre a regra estrita do triângulo (cada lado menor
 * que a soma dos outros): uma geometria impossível nunca passa por causa da tolerância.
 */
export function measurementError(m: Measurements, key: MeasurementKey, tolerance = DEFAULT_TOLERANCE) {
 const metres = (id: MeasurementKey) => m[id]?.metres;
 const format = (value: number) => Number(value.toFixed(8)).toLocaleString('pt-BR',{maximumFractionDigits:8})+' m';
 const checks: [MeasurementKey[], string][] = [
  [['ab','bc','ac'],'triângulo A–B–C'],
  [['da','cd','ac'],'triângulo A–D–C'],
  [['ab','bc','cd','da'],'contorno A–B–C–D']
 ];
 const limits = checks.filter(([ids])=>ids.includes(key) && ids.every(id=>metres(id)!==undefined))
  .map(([ids,name])=>{
   const others=ids.filter(id=>id!==key).map(id=>metres(id)!);
   const total=others.reduce((sum,value)=>sum+value,0);
   return {name,min:Math.max(0,2*Math.max(...others)-total),max:total};
  });
 if (limits.length) {
  const min=Math.max(...limits.map(item=>item.min));
  const max=Math.min(...limits.map(item=>item.max));
  const value=metres(key)!;
  if (min>=max-1e-9) return 'As medidas já salvas não permitem um valor compatível. Revise as paredes e a diagonal.';
  const conflicts=limits.filter(item=>value<=item.min+1e-9 || value>=item.max-1e-9);
  if (conflicts.length) {
   return 'Medida incompatível com '+conflicts.map(item=>item.name).join(' e ')+
    '. Informe um valor maior que '+format(min)+' e menor que '+format(max)+', ou revise as cotas salvas.';
  }
 }
 if (['ab','offset','door'].includes(key)) {
  const wall=metres('ab'), offset=metres('offset'), door=metres('door');
  if (wall!==undefined && (offset??0)+(door??0)>wall+tolerance+1e-9) {
   if(key==='ab') return 'A parede precisa ter pelo menos '+format((offset??0)+(door??0))+' para acomodar a porta.';
   const available=wall-(key==='offset' ? door??0 : offset??0);
   if(available<0 || (key==='door' && available<=1e-9)) return 'Não há espaço para a abertura. Revise a posição da porta ou a parede A–B.';
   return 'A porta ultrapassa a parede A–B. O máximo para esta medida é '+format(available)+'.';
  }
 }
 if (['height','doorHeight'].includes(key)) {
  const ceiling=metres('height'), top=metres('doorHeight');
  if (ceiling!==undefined && top!==undefined && top>ceiling+tolerance+1e-9) {
   return key==='doorHeight' ? 'A altura da porta deve ser de até '+format(ceiling)+'.' :
    'O forro deve ter pelo menos '+format(top)+' para comportar a altura da porta.';
  }
 }
 return '';
}

/** Forma de uma abertura extra: parede conhecida e três cotas em metros (posição ≥ 0; largura e altura > 0). */
export function validOpening(opening: any) {
 const metre=(value: any,min: number,strict: boolean)=>Boolean(value)&&Number.isFinite(value.metres)&&value.metres<=1000&&
  (strict?value.metres>min:value.metres>=min)&&value.method==='trena';
 return Boolean(opening)&&openingWalls.some(([key])=>key===opening.wall)&&
  metre(opening.offset,0,false)&&metre(opening.width,0,true)&&metre(opening.height,0,true);
}

/**
 * Por que uma abertura extra não cabe, em linguagem simples; vazio se está compatível.
 * Mesmas regras da porta do corredor: cabe na parede e no pé-direito (com a tolerância) e não pode
 * se sobrepor a outra abertura da mesma parede, inclusive a porta do corredor (parede A–B).
 * O que ainda não foi medido (parede, pé-direito) não gera erro.
 */
export function openingError(m: Measurements, openings: Opening[], index: number, tolerance = DEFAULT_TOLERANCE) {
 const item=openings[index];
 if(!validOpening(item))return 'Abertura incompleta: informe a parede, a posição, a largura e a altura.';
 const format=(value: number)=>Number(value.toFixed(8)).toLocaleString('pt-BR',{maximumFractionDigits:8})+' m';
 const label=openingWalls.find(([key])=>key===item.wall)![1];
 const start=item.offset.metres,end=start+item.width.metres;
 const wall=m[item.wall]?.metres;
 if(wall!==undefined&&end>wall+tolerance+1e-9)
  return 'A abertura passa do fim da '+label+' ('+format(wall)+'). O máximo para a largura aqui é '+format(Math.max(0,wall-start))+'.';
 const ceiling=m.height?.metres;
 if(ceiling!==undefined&&item.height.metres>ceiling+tolerance+1e-9)
  return 'A altura da abertura deve ser de até '+format(ceiling)+' (o pé-direito).';
 const others: [number,number,string][]=openings.flatMap((other,i)=>i!==index&&validOpening(other)&&other.wall===item.wall?
  [[other.offset.metres,other.offset.metres+other.width.metres,'outra abertura']] as [number,number,string][]:[]);
 const doorAt=doorOffset(m);
 if(item.wall==='ab'&&doorAt&&m.door)others.push([doorAt.metres,doorAt.metres+m.door.metres,'a porta do corredor']);
 for(const [from,to,name] of others)
  if(start<to-tolerance-1e-9&&from<end-tolerance-1e-9)return 'A abertura se sobrepõe a '+name+' na '+label+'.';
 return '';
}

/** Cotas que podem ficar sem valor: a diagonal (calculada) e a distância do canto A até a porta (presumida no meio). */
export const OPTIONAL_KEYS: readonly string[] = ['ac','offset'];
export const isOptional = (key: string) => OPTIONAL_KEYS.includes(key);

/** Quanto as paredes opostas podem diferir (m) para o ambiente ser tratado como retângulo. */
export const RECTANGLE_TOLERANCE = 0.05;

/**
 * Diagonal A–C: a medida, se existe; senão, calculada (Pitágoras) quando as paredes opostas são iguais (retângulo).
 * `null` se faltam paredes ou se o ambiente não é retangular (aí a diagonal precisa ser medida para definir a forma).
 */
export function diagonalOf(m: Measurements): {metres: number; derived: boolean} | null {
 if (m.ac) return {metres: m.ac.metres, derived: false};
 const [ab,bc,cd,da] = (['ab','bc','cd','da'] as const).map(key => m[key]?.metres);
 if (ab===undefined || bc===undefined || cd===undefined || da===undefined) return null;
 if (Math.abs(ab-cd) > RECTANGLE_TOLERANCE+1e-9 || Math.abs(bc-da) > RECTANGLE_TOLERANCE+1e-9) return null;
 return {metres: Math.round(Math.hypot((ab+cd)/2,(bc+da)/2)*10000)/10000, derived: true};
}

/** A diagonal precisa ser medida: as quatro paredes estão medidas, mas as opostas diferem e não dá para calculá-la. */
export function diagonalNeeded(m: Measurements): boolean {
 return !m.ac && (['ab','bc','cd','da'] as const).every(key => m[key]) && diagonalOf(m) === null;
}

/**
 * Distância do canto A até a porta: a medida, se existe; senão, a porta no meio da parede A–B (presumida).
 * `null` se faltam a parede ou a largura da porta.
 */
export function doorOffset(m: Measurements): {metres: number; presumed: boolean} | null {
 if (m.offset) return {metres: m.offset.metres, presumed: false};
 const wall=m.ab?.metres, door=m.door?.metres;
 if (wall===undefined || door===undefined) return null;
 return {metres: Math.max(0,Math.round((wall-door)/2*10000)/10000), presumed: true};
}

export function geometry(m: Measurements): [number, number][] | false | null {
 const [ab,bc,cd,da] = steps.slice(0,4).map(([key]) => m[key]?.metres);
 const ac = diagonalOf(m)?.metres;
 if (ab===undefined || bc===undefined || cd===undefined || da===undefined || ac===undefined) return null;
 if (Math.abs(ab-bc) >= ac || ab+bc <= ac || Math.abs(da-cd) >= ac || da+cd <= ac) return false;
 const bx = (ab*ab+ac*ac-bc*bc)/(2*ac);
 const dx = (da*da+ac*ac-cd*cd)/(2*ac);
 return [[0,0],[bx,Math.sqrt(Math.max(0,ab*ab-bx*bx))],[ac,0],[dx,-Math.sqrt(Math.max(0,da*da-dx*dx))]];
}

/**
 * Lê a medida como o usuário fala, devolvendo metros ou `null` se não der para entender.
 * Aceita `2,40`, `2.40`, `2,4 m`, `240 cm`, `2m40` e `2 m 40` (após o "m", dois dígitos são centímetros).
 * Número sem unidade vale a unidade escolhida pela pessoa (`unit`, metros por padrão): nunca se adivinha a unidade.
 */
export type Unit = 'm' | 'cm';

export function parseMeasure(raw: string, unit: Unit = 'm'): number | null {
 const text = raw.trim().toLowerCase().replace(/\s+/g, '');
 const number = '(\\d+(?:[,.]\\d+)?)';
 const decimal = (s: string) => Number(s.replace(',', '.'));
 let match: RegExpMatchArray | null;
 let metres: number;
 if ((match = text.match(new RegExp('^' + number + '$')))) metres = decimal(match[1]) / (unit === 'cm' ? 100 : 1); // sem unidade: vale a unidade escolhida
 else if ((match = text.match(new RegExp('^' + number + '(?:m|metros?)$')))) metres = decimal(match[1]);
 else if ((match = text.match(new RegExp('^' + number + 'cm$')))) metres = decimal(match[1]) / 100;
 else if ((match = text.match(/^(\d+)m(\d{2})(?:cm)?$/))) metres = Number(match[1]) + Number(match[2]) / 100;
 else return null;
 return Math.round(metres * 10000) / 10000;
}

/**
 * Medida digitada em um campo com limites próprios, em metros. Reaproveita `parseMeasure` (vírgula, ponto, "cm", "2m70"):
 * `null` se estiver vazia, for inválida ou ficar fora de `[min, max]`.
 */
export function measureInRange(raw: string, min: number, max: number, unit: Unit = 'm'): number | null {
 const value = parseMeasure(raw, unit);
 return value !== null && value >= min && value <= max ? value : null;
}

/**
 * Coordenada digitada (posição ao longo do corredor), em metros, com sinal opcional (`-`, `−` ou `+`).
 * A grandeza vem de `parseMeasure` (vírgula, ponto, "cm", "2m70"), a mesma regra das cotas; só o sinal é novo.
 * Separador decimal no fim ("1,", durante a digitação) vale como o inteiro. Vale apenas para coordenadas: dimensões físicas continuam sem aceitar negativos. `-0` vira `0`.
 */
export function coordinateInRange(raw: string, min: number, max: number, unit: Unit = 'm'): number | null {
 const text = raw.trim().replace(/^([-\u2212+])\s*/, '').replace(/(\d)[,.]$/, '$1');
 const negative = /^[-\u2212]/.test(raw.trim());
 const magnitude = parseMeasure(text, unit);
 if (magnitude === null) return null;
 const value = negative && magnitude !== 0 ? -magnitude : magnitude;
 return value >= min && value <= max ? value : null;
}

/**
 * Número decimal digitado em campos que NÃO são comprimentos (dBm, dB, GHz, Mb/s, %): vírgula ou ponto, sinal opcional
 * (`-`, `−`, `+`), sem unidade ("cm" e "m" não existem aqui). Separador no fim ("1,") vale como o inteiro, para a digitação.
 * Devolve `null` se vazio, inválido ou fora de `[min, max]`; `-0` vira `0`. Limites e sinal permitido são de cada campo.
 */
export function parseDecimal(raw: string, min = -Infinity, max = Infinity): number | null {
 const text = raw.trim().replace(/\u2212/g, '-').replace(/(\d)[,.]$/, '$1');
 if (!/^[-+]?(?:\d+(?:[,.]\d+)?|[,.]\d+)$/.test(text)) return null;
 const value = Number(text.replace(',', '.'));
 const clean = value === 0 ? 0 : value;
 return Number.isFinite(clean) && clean >= min && clean <= max ? clean : null;
}

export function previewMeasurement(raw: string, key: string, unit: Unit = 'm') {
 const value = parseMeasure(raw, unit);
 return value !== null && value <= 1000 && (key === 'offset' ? value >= 0 : value > 0) ? value : null;
}

export function validLayout(item: any,count: number) {
 const index=(n: number)=>Number.isInteger(n)&&n>=0&&n<count;
 const optional=(n: number|null,min: number,max: number)=>n===null||(Number.isFinite(n)&&n>=min&&n<=max);
 return Boolean(item && Object.hasOwn(featureNames,item.kind) && index(item.first) &&
  (item.second===null||(index(item.second)&&item.second!==item.first)) &&
  optional(item.gap,0,200)&&optional(item.shift,-200,200)&&optional(item.height,.01,30));
}

export function validCorridor(item: any,count: number) {
 const optional=(n: number|null,min: number,max: number)=>n===null||(Number.isFinite(n)&&n>=min&&n<=max);
 return Boolean(item && (item.name===undefined||typeof item.name==='string'&&item.name.length<=120) &&
  optional(item.width,0,200) && optional(item.height,.01,30) && Array.isArray(item.rooms) &&
  item.rooms.every((e: any)=>Number.isInteger(e?.room)&&e.room>=0&&e.room<count&&(e.side===-1||e.side===1)&&optional(e.at,-200,200)) &&
  new Set(item.rooms.map((e: any)=>e.room)).size===item.rooms.length);
}

/**
 * Cópia do projeto sem o ambiente `index`: descarta as ligações dele, tira-o dos corredores e reindexa o resto.
 * Não altera o projeto recebido. Usar só com projeto já migrado por `upgradeProject`.
 */
export function withoutRoom<T extends SurveyProject>(project: T, index: number): T {
 const shift=(n: number)=>n>index?n-1:n;
 const copy: T={...project,rooms:project.rooms.filter((_,i)=>i!==index)};
 if(project.distances)copy.distances=(project.distances as any[]).filter(d=>d.from!==index&&d.to!==index)
  .map(d=>({...d,from:shift(d.from),to:shift(d.to)}));
 if(project.corridors)copy.corridors=project.corridors.map(c=>({...c,
  rooms:c.rooms.filter(e=>e.room!==index).map(e=>({...e,room:shift(e.room)}))}));
 if(project.capacity)copy.capacity=(project.capacity as any[]).map(g=>{
  if(g.room===undefined)return g;
  const {room,...rest}=g;
  return room===index?rest:{...rest,room:shift(room)};
 });
 return copy;
}

/** Lista de corredores válida: cada um válido e nenhum ambiente em mais de um corredor. */
export function validCorridors(list: any,count: number) {
 if(!Array.isArray(list)||!list.every((item: any)=>validCorridor(item,count)))return false;
 const rooms=list.flatMap((item: Corridor)=>item.rooms.map(e=>e.room));
 return new Set(rooms).size===rooms.length;
}

/**
 * Leva um projeto lido ao formato atual (idempotente): `layout` vira `corridor` e `corridor` vira `corridors`.
 * Roda ao abrir e ao importar. Altera e devolve o próprio objeto.
 */
export function upgradeProject<T extends SurveyProject>(project: T): T {
 if(project.layout){project.corridor??=layoutToCorridor(project.layout as any);delete project.layout;}
 if(project.corridor){
  if(!project.corridors?.length)project.corridors=[{name:'Corredor 1',...project.corridor}];
  delete project.corridor;
 }
 return project;
}

/**
 * Converte o modelo antigo (primeiro ambiente de um lado, segundo do lado oposto, com um vão)
 * em um corredor com um ambiente de cada lado. O desenho resultante é idêntico ao antigo.
 * O tipo do vão (`kind`) deixa de existir: o vão passa a ser sempre o corredor.
 */
export function layoutToCorridor(layout: {first: number; second: number|null; gap: number|null; shift: number|null; height: number|null}): Corridor {
 const rooms: CorridorRoom[]=[{room:layout.first,side:-1,at:0}];
 if(layout.second!==null&&layout.shift!==null)rooms.push({room:layout.second,side:1,at:layout.shift});
 return {width:layout.gap,height:layout.height,rooms};
}

export function validCapacityPlan(plan: any){
 const range=(value: unknown,min: number,max: number)=>value===undefined||typeof value==='number'&&Number.isFinite(value)&&value>=min&&value<=max;
 return Boolean(plan&&typeof plan==='object'&&!Array.isArray(plan)&&range(plan.clientsPerAp,1,500)&&Number.isInteger(plan.clientsPerAp??1)&&
  range(plan.apMbps,1,100000)&&(plan.linkMbps===undefined||plan.linkMbps===null||range(plan.linkMbps,1,1000000)));
}

export function validCapacity(item: any){
 const range=(key: string,min: number,max: number)=>Number.isFinite(item[key])&&item[key]>=min&&item[key]<=max;
 return Boolean(item&&typeof item.name==='string'&&item.name.trim()&&item.name.length<=120&&
  Number.isInteger(item.count)&&range('count',1,100000)&&range('peak',0,100)&&range('internet',0,10000)&&range('intranet',0,10000));
}


export function nextMeasurementStep(measurements: Measurements): number {
 const pending=steps.findIndex(([key])=>!measurements[key] && key!=='offset' && !(key==='ac' && !diagonalNeeded(measurements)));
 if(pending!==-1)return pending;
 const inconsistent=steps.findIndex(([key])=>measurementError(measurements,key));
 return inconsistent===-1?steps.length:inconsistent;
}
