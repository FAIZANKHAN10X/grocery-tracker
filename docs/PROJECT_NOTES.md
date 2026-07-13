# Project notes — Grocery Tracker

## Product goal

A **personal** grocery expense and credit tracker. One person logs what they buy, how much they paid, and what they still owe — optionally noting which store.

Not a shop-owner tool. Not CRM. Not multi-customer POS.

## Core entities

| Entity | Purpose |
|--------|---------|
| **Purchase** | Shopping trip / receipt: date, store, many items, totals, status |
| **PurchaseItem** | One grocery line on a purchase |
| **Payment** | Money applied to a purchase session |
| **Store** | Optional place of purchase (grouping / context only) |
| **LedgerSummary** | Personal KPIs: spent, paid, credit remaining |

Currency: Indian Rupees (INR).

## Status model

- **paid** — fully paid  
- **partial** — some paid, balance > 0  
- **credit** — nothing paid yet  

Status is derived from amounts in the service layer.

## Filters

- Week / month / all time on dashboard, purchases, ledger, payments, reports  
- Status filter on purchases & ledger  
- Optional store search  

## Out of scope (now)

- Customer management  
- Multi-user shop owner accounts  
- Inventory / stock  
- Supabase auth (later)  
- Offline PWA  

## UX principles

1. Personal finance feel — calm, practical  
2. Mobile first, one-thumb nav  
3. Optional store is secondary context  
4. Loading / empty / error on data screens  

## Success for reorientation milestone

- No customer routes or types in the product surface  
- Seed data is personal grocery + stores  
- Copy says “you spent / you owe” not “sales / customers”  
- Service layer still Supabase-ready  
