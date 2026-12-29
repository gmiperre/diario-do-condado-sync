# Diário do Condado, versão com sincronização

Aplicativo de acompanhamento da gestação e do primeiro ano do bebê. Tudo em um único arquivo `index.html`: sem backend próprio, sem dependências externas e sem instalação.

Este repositório é a versão **com sincronização opcional**: o mesmo app, com a possibilidade de manter um diário compartilhado entre aparelhos usando um projeto Supabase da própria família. Sem configurar nada, ele funciona exatamente como a versão local, só no aparelho.

Versão atual: 10.5

## O que o app faz

- **Hoje**: o resumo do dia, com atalhos de registro em um toque.
- **Agenda**: consultas, exames e compromissos.
- **Cuidados**: listas de preparação e plano de parto.
- **Enxoval**: itens, quantidades, compras, orçamento e encomendas.
- **Mãe**: água, sono, ocorrências, glicose, contador de contrações e movimentos do bebê.
- **Bebê**: rotina (mamadas, sono, fraldas, banho), vacinas e crescimento.
- **Memórias**: fotos e textos guardados por data.
- **Dados**: backup, restauração, tema e sincronização.

Também fazem parte do app a Jornada (marcos da gestação e do primeiro ano), o Lançamento rápido por texto livre (um registro por vez ou uma lista colada, com revisão linha por linha) e os modos claro, escuro e automático.

## Como usar

1. Abra o endereço do GitHub Pages deste repositório.
2. No iPhone, o menu do Safari permite adicionar o app à Tela de Início e abrir em um toque.
3. Se a gestação ainda não estiver configurada, o app pede a data e a idade gestacional na primeira tela.

Sem configurar a sincronização, não há conta, login nem chamada de rede.

## Sincronização entre aparelhos (opcional)

A sincronização usa um projeto **Supabase da própria família**. O app não tem servidor próprio e não guarda credenciais no código.

A configuração acontece na tela **Dados, Sincronização entre aparelhos**, em três etapas guiadas:

1. **Conexão com o Supabase**: a URL do projeto e a chave pública (`anon`).
2. **Sua conta**: e-mail e senha, uma conta por pessoa.
3. **Diário da família**: quem cria recebe um código de convite de 6 letras; a outra pessoa entra com esse código no aparelho dela.

Depois disso o app sincroniza sozinho (a cada 15 segundos e ao voltar para a aba). O botão "Sincronizar agora" força um ciclo.

O script SQL do banco acompanha o app e cria as tabelas, as políticas de acesso por linha (RLS) e as funções usadas na sincronização.

## O que vai para a nuvem

- Vão: os registros do diário (rotina, cuidados, enxoval, memórias, plano de parto, gestação, vacinas, crescimento e afins).
- Não vão: o tema claro/escuro, que é preferência de cada aparelho.

O acesso é restrito aos membros do diário da família por políticas de RLS no banco. Quem não está na família não consegue ler nem gravar, mesmo com a chave pública em mãos.

## Segurança

- A chave `anon` é pública por natureza e pode aparecer no app; ela só permite o que as políticas de RLS autorizam.
- A chave `service_role` **nunca** deve ser usada no app nem versionada.
- O repositório não contém URL de projeto, chaves, código de convite nem dados de nenhuma família.

## Onde ficam os dados

- Os dados ficam no **armazenamento local do navegador** (localStorage) e, quando a sincronização está configurada, também no projeto Supabase da família.
- O navegador guarda dados **por domínio**, não por pasta. Como esta versão e a versão local ficam em `gmiperre.github.io`, as duas URLs leem o **mesmo diário** no mesmo aparelho, e "Apagar tudo" em uma delas afeta a outra.
- "Apagar tudo" zera o diário **neste aparelho** e sai do diário da família, para que a sincronização não traga os dados de volta. A cópia na nuvem não é apagada por essa ação.
- O **backup em JSON** (Dados, "Baixar backup JSON") é a rede de segurança. Sincronização não é backup: um registro apagado por engano some nos dois aparelhos.

## Publicar

O app é um arquivo estático. Para publicar, substitua o `index.html` deste repositório e faça commit. O GitHub Pages serve o arquivo direto, sem etapa de build.

## Compatibilidade

Navegadores modernos, em celular e desktop. O app é testado em Chrome, Safari (iOS) e Firefox recentes.

## Avisos

- Este app não substitui acompanhamento médico. Ele registra o que você anota e não interpreta resultados.
- Faça backups com regularidade. A sincronização protege contra perder o aparelho, não contra apagar um registro por engano.
