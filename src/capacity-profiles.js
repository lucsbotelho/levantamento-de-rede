/**
 * RF-16: perfis prontos de capacidade e a frase de cada campo.
 * Os números são PONTOS DE PARTIDA estimados, não medições nem norma: o técnico ajusta ao setor real.
 */
export const PROFILES = [
 {id: 'paciente', label: 'Paciente', peak: 40, internet: 2, intranet: 0.5,
  note: 'Celular e tablet pessoais, uso leve, pouca coisa na rede interna.'},
 {id: 'enfermagem', label: 'Enfermagem', peak: 60, internet: 1, intranet: 2,
  note: 'Tablet e estação móvel com prontuário: muito uso da rede interna.'},
 {id: 'medico', label: 'Médico', peak: 60, internet: 2, intranet: 3,
  note: 'Prontuário, exames e imagens: a maior demanda interna por dispositivo.'},
 {id: 'administrativo', label: 'Administrativo', peak: 70, internet: 3, intranet: 3,
  note: 'Computador e telefone o dia todo, quase todos ativos ao mesmo tempo.'},
 {id: 'visitante', label: 'Visitante', peak: 30, internet: 2, intranet: 0,
  note: 'Só internet, poucos ao mesmo tempo, sem acesso à rede interna.'},
];

/** Uma frase por campo, na língua do local (não da rede). */
export const FIELD_HELP = {
 count: 'Quantos aparelhos desse tipo existem no setor.',
 peak: 'De cada 100 aparelhos, quantos estão usando a rede ao mesmo tempo no horário de maior movimento.',
 internet: 'Quanto cada aparelho ativo puxa da internet, em média.',
 intranet: 'Quanto cada aparelho ativo usa da rede interna (sistemas, prontuário), em média.',
};

export const profileById = id => PROFILES.find(p => p.id === id) ?? null;
