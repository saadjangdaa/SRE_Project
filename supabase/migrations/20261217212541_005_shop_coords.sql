create function public.shop_coords(p_shop uuid)
returns table (lat double precision, lng double precision)
language sql stable set search_path = public, extensions as $$
  select st_y(location::geometry), st_x(location::geometry) from public.barber_shops where id = p_shop;
$$;
revoke execute on function public.shop_coords(uuid) from public, anon;
grant execute on function public.shop_coords(uuid) to authenticated;
