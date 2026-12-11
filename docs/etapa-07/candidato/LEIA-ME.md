# Versão candidata 1.0.0-rc.2

**Não é uma release oficial.** Candidata à V1.0, aguardando a homologação física e a aprovação final. Não há tag definitiva.

| | |
|---|---|
| Arquivo | `Levantamento-de-Rede-v1.0.0-rc.2.html` (HTML único, autônomo, funciona offline) |
| SHA-256 | `63d12bda7add9a38ca8f806d9dd285162ccf215d441a8c538817032ab9dfd80f` |
| Gerado de | commit `73265f3` (código e testes da Etapa 07, com as correções D4 e D5) da branch `claude/etapa-07-homologacao` |
| Substitui | `1.0.0-rc.1` (SHA-256 `c953dde9…188c`, commit `90bfbf6`), que **não deve mais ser usado**: tinha o aviso de cópia inverídico (D4) e o descarte de ambiente cadastrado (D5) |
| Identificação no app | rodapé "versão 1.0.0-rc.2" e `<meta name="application-version">` |
| Dependência embutida | Three.js 0.187.0 (MIT); o aviso de licença está **dentro** do HTML (`#licencas-terceiros`) e em `THIRD-PARTY-NOTICES.md` |
| Projeto de demonstração | `docs/demos/Rede-Demo-Hospital-Completo.json` (hospital fictício) e `docs/demos/` |
| Manual | `docs/MANUAL.md`; limitações em `docs/LIMITACOES.md` |

## Como conferir o arquivo

```
sha256sum -c SHA256SUMS        # Linux/macOS (na pasta do arquivo)
Get-FileHash Levantamento-de-Rede-v1.0.0-rc.2.html -Algorithm SHA256   # Windows (PowerShell)
```

## Como reproduzir o arquivo a partir do código

```
git checkout 73265f3 && npm ci && npm run build
sha256sum dist/index.html     # deve coincidir com o SHA-256 acima (o build é determinístico: verificado duas vezes)
```

## Uso

Copie o HTML para o aparelho e abra no navegador. Os dados ficam só naquele navegador: exporte o JSON como backup (veja o manual). Para testar sem dados reais, importe o projeto de demonstração.
