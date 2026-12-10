-- Noodle, Focus Maze and Table Tennis leave the shop and the Break room. Anyone who bought one gets the price back as spendable points.
update public.user_stats s set pts = s.pts + x.refund
from (select o.user_id, sum(i.price)::int as refund from public.owned_items o join public.shop_items i on i.id = o.item_id
      where o.item_id in ('game-noodle', 'game-maze', 'game-tennis') group by o.user_id) x
where s.user_id = x.user_id;
delete from public.owned_items where item_id in ('game-noodle', 'game-maze', 'game-tennis');
delete from public.shop_items where id in ('game-noodle', 'game-maze', 'game-tennis');
