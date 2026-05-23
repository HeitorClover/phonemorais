# Phones Morais — Loja Virtual de Celulares

Projeto IHC — sistema completo de e-commerce frontend com **HTML, CSS, JavaScript e Bootstrap 5**, usando **LocalStorage** para persistência.

## Como executar

Basta abrir `index.html` no navegador (de preferência via Live Server do VS Code para evitar problemas de path).

## Credenciais de demonstração

| Perfil   | Usuário / E-mail            | Senha     |
|----------|-----------------------------|-----------|
| Admin    | `admin`                     | `admin123`|
| Empresa  | `empresa@phones.com`        | `123456`  |
| Cliente  | `cliente@phones.com`        | `123456`  |

## 10 funcionalidades implementadas

1. **Cadastro e login** com 3 papéis (cliente, empresa, admin) e validações
2. **Catálogo** com busca, filtros (categoria, marca, preço) e ordenação
3. **Carrinho de compras** persistente por usuário
4. **Checkout** com endereço, forma de pagamento e validações
5. **Painel Admin** — CRUD de produtos, gestão de pedidos e usuários, dashboard
6. **Painel Empresa** — controle de estoque e vendas
7. **Histórico de pedidos** do cliente com status em tempo real
8. **Avaliações** com estrelas e comentários nos produtos
9. **Lista de favoritos** (wishlist)
10. **Modo claro/escuro** + **Notificações push** (sino + toasts)

## Princípios de IHC aplicados (Heurísticas de Nielsen)

- **Visibilidade do status**: toasts em todas ações, badge do carrinho/notificações, breadcrumbs, indicador de etapa no checkout
- **Linguagem do usuário**: termos em português claro ("Esgotado", "Restam X unidades")
- **Controle e liberdade**: botão de voltar, "Continuar comprando", confirmações antes de ações destrutivas
- **Consistência**: navbar/footer iguais em todas páginas, paleta e tipografia uniformes
- **Prevenção de erros**: validação inline em formulários, confirm() em exclusões, limite de estoque no carrinho
- **Reconhecimento, não memorização**: filtros visíveis, breadcrumbs, ícones com texto
- **Eficiência**: atalhos como botão "Adicionar" direto no card, busca incremental
- **Estética minimalista**: tema tech dark/neon com acentos limitados
- **Ajuda na recuperação**: mensagens claras de erro com sugestão de ação
- **Ajuda e documentação**: credenciais demo na tela de login, placeholders explicativos

## Estrutura de arquivos

```
ProjetoIHC/
├── index.html         # Home
├── login.html         # Login (3 papéis)
├── register.html      # Cadastro
├── catalog.html       # Catálogo com filtros
├── product.html       # Detalhes + avaliações
├── cart.html          # Carrinho
├── checkout.html      # Finalização
├── orders.html        # Histórico do cliente
├── wishlist.html      # Favoritos
├── admin.html         # Painel administrativo
├── company.html       # Painel da empresa
├── css/styles.css     # Tema completo (dark/light)
└── js/app.js          # Core (PM namespace)
```

## Próximo passo: migração para MySQL

Quando estiver pronto, eu te guio para:
1. Criar o schema MySQL (users, products, orders, order_items, reviews, wishlist, notifications)
2. Subir backend Node.js + Express + mysql2
3. Substituir as funções de `localStorage` em `js/app.js` por chamadas `fetch()` à API
