# Stater

Transforma os resultados do Qualtrics Stats iQ em gráficos, tabelas e resumos fáceis de ler, organizados por marca.

**Abrir:** https://cookiept.github.io/stater/

## Como funciona
1. Exporta a análise do Stats iQ para Excel. Cada tab explica como em "Como importar".
2. Abre a tab no Stater e arrasta o Excel.
3. Vês os números principais, os gráficos e o resumo, e podes exportar para PDF ou PowerPoint.

## Privacidade
Os ficheiros são lidos só no browser e ficam guardados apenas nesse computador. Nenhum dado é enviado para a internet nem guardado neste repositório.

## Tecnologia
HTML, CSS e JavaScript, sem passo de build. Usa Apache ECharts (gráficos), PptxGenJS (PowerPoint) e SheetJS (leitura de Excel).

Para correr localmente, basta um servidor estático, por exemplo `npx serve .`
