alter table private.paper_orders drop constraint if exists paper_orders_fill_state_check;
alter table private.paper_orders add constraint paper_orders_fill_state_check
check (
  (status='pending' and review_status='pending' and filled_quantity=0)
  or (status='filled' and review_status in ('approved','audit_only') and filled_quantity=quantity)
  or (status='cancelled' and review_status='rejected' and filled_quantity<=quantity)
);
