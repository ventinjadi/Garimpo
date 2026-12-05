# Garimpo

## Salvos do Instagram no Opera para computador

1. Baixe e extraia o código do repositório. Abra `opera://extensions`, ative **Modo de desenvolvedor**, escolha **Carregar extensão descompactada** e selecione a pasta `extension` que contém o manifesto. No Chrome, use `chrome://extensions`.
2. No Instagram já conectado, abra **Perfil → Salvos** e entre em uma coleção. Deixe alguns posts à vista, abra a extensão Garimpo, clique em **Coletar posts visíveis** e depois em **Baixar JSON para o Garimpo**.
3. Entre no Garimpo e abra **Importar**. Selecione o JSON, clique em **Analisar importação**, revise a contagem e confirme. Os novos itens aparecem na **Triagem**.
4. Para conferir a deduplicação, analise o mesmo arquivo outra vez. A prévia deve mostrar zero novos salvos. Para coletar outros posts, role a grade e repita a coleta.

A coleta é manual e limitada aos links de posts e reels que o Instagram mostra na área visível da grade. O título usa o texto exibido no link, quando disponível. Miniaturas sem texto geram apenas o link. A data original fica em branco. Mudanças na página do Instagram podem afetar a coleta.

A extensão Manifest V3 usa apenas `activeTab` e `scripting`. O arquivo fica no computador. Somente a confirmação no Garimpo grava os itens na conta, usando a autenticação do app. A extensão não lê cookies, tokens ou senhas.

## Testes

Na raiz do repositório, execute `node --test tests/import.test.cjs` com Node 22 ou superior. Os testes usam dados fictícios. Para incluir a fixture HTML renderizada, defina `CHROMIUM` com o caminho do executável do Chrome ou Chromium antes de rodar o comando.
