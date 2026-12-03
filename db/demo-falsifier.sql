-- =====================================================================
--  DÉMO : modifier une décision « à la main », directement dans la base,
--  sans passer par l'application. Ensuite, dans l'onglet Historique,
--  cliquer sur « Vérifier l'historique » : la modification est détectée.
--
--  psql -U postgres -d pollution -f C:\dev\nuitinfo\db\demo-falsifier.sql
-- =====================================================================
UPDATE detective_decisions
SET motif = motif || ' (modifié en douce)'
WHERE id = (SELECT MIN(id) FROM detective_decisions)
RETURNING id, motif;
