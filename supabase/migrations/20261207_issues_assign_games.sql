-- Assigns the 17 Alea reports that did not name a game (Jay, 7 Dec 2026).
-- Evidence per row is in support_issues.note: Kerma thread answer, Kerma round report, or the public round replay.
update support_issues s set game=v.g, note=v.n from (values
(75,'Snoop Olympus Empire','Alea 61403, round c82bdb5b; Kerma reply names Snoop Olympus'),
(69,'Sweetie Rush','Alea 62973, round 510c7ee1; Kerma Sweetie Rush investigation 1 Nov'),
(68,'Sweetie Rush','Alea 62998, 63001, 63002; Kerma Sweetie Rush investigation 1 Nov'),
(66,'Sweetie Rush','Alea 63025, round 03b04441; Kerma Sweetie Rush investigation 1 Nov'),
(65,'Sweetie Rush','Alea 63062, round c083ed77; Kerma Sweetie Rush investigation 1 Nov'),
(55,'Virtual Craps','Alea 63574, round 56bf35c6; Alea confirmed Virtual Craps in thread'),
(54,'Virtual Craps','Alea 63594, round 56797ee3; replay shows virtual-craps'),
(51,'Virtual Craps','Alea 63558, round d7baef83; Kerma replay link is virtual-craps'),
(44,'Sweetie Rush','Alea 63918, round 87b86bb0; Kerma reply and replay link'),
(41,'Virtual Craps','Alea ticket by Karlo, round a9ea1b14; Kerma reply'),
(28,'Virtual Craps','Alea 64672, round 62f0c0c7; Kerma reply'),
(27,'Big Bad Spins','Alea 64697, round 86956371; Kerma reply'),
(25,'Big Bad Spins','Alea 64725, round 0053e7b2; Kerma reply'),
(23,'Big Bad Spins','Alea 64850, round fb35076c; replay shows big-bad-spins; no Kerma answer in thread'),
(19,'Big Bad Spins','Alea 64895, round 8d2acae2; Kerma reply'),
(18,'Big Bad Spins','Alea 64903, round 76a7bca5; Kerma reply'),
(9,'3 Blazin'' Chillies Calientes','Alea 65210, round 7448e78c; replay shows 3-blazin-chillies-calientes')
) as v(i,g,n) where s.id=v.i and s.game='Not named';

-- The early November open round wave was Sweetie Rush (Kerma report 1 Nov), not Virtual Craps.
update support_defects set game='Sweetie Rush', found_on='2026-10-31', fixed_on='2026-11-02',
 summary='The completion request after a spin did not reach the server, so 8 reported Spinquest rounds stayed open and new spins were refused. Wins were held until the 24 hour automatic close; automatic close for Alea lowered to 2 hours.',
 impact='382.60 SC credited late, no funds lost; 87 refused spin attempts, none charged'
 where id=1;
insert into support_defects(operator_key,game,found_on,fixed_on,summary,impact,source_url)
select 'alea','Virtual Craps','2026-11-06','2026-11-07','Rounds stuck open on Spinquest the day Virtual Craps launched there. Game fix live 7 Nov 00:10 UTC; rounds closed and paid.','812.32 SC across 9 rounds credited late; no funds lost','https://trivelta.slack.com/archives/C0AGUNPCABZ'
where not exists (select 1 from support_defects where game='Virtual Craps' and found_on='2026-11-06');
