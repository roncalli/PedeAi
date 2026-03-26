# Banco de Dados

## Entidades Principais

- `profiles`: consumidor, lojista, admin e entregador.
- `stores`: metadados da loja, endereço e modo de entrega.
- `store_fee_configurations`: comissão, taxa fixa e configuração logística.
- `delivery_neighborhood_fees`: tabela de preço por bairro.
- `products`: catálogo da loja.
- `coupons`: cupons de loja ou plataforma.
- `orders`: totais consolidados, pagamento e repasse.
- `order_items`: snapshot dos itens comprados.
- `deliveries`: atribuição e rastreio da entrega.
- `payment_events`: eventos brutos recebidos dos meios de pagamento.

## Regras de Cálculo

- Comissão percentual e taxa fixa são mutuamente exclusivas.
- Cupom `store` impacta o repasse do lojista.
- Cupom `platform` impacta a margem da plataforma.
- A taxa de entrega pode vir de bairro ou de distância.

## Funções SQL

- `calculate_platform_fee_cents`
- `calculate_coupon_discount_cents`
- `calculate_delivery_fee_cents`
- `execute_sql`
- `execute_sql_mutation`

