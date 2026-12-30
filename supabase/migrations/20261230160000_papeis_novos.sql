-- Do que pode mais para o que pode menos: a ordem é usada nas comparações da migração seguinte.
-- Em arquivo próprio porque o Postgres não deixa usar um valor na transação que o criou.
alter type public.papel rename value 'funcionario' to 'atendente';
alter type public.papel add value 'gerente' after 'dono';
alter type public.papel add value 'tecnico' after 'atendente';
