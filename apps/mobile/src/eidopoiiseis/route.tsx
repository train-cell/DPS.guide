import { useCallback, useEffect, useMemo, useState } from 'react';
import type { Programma } from '@dps/core';
import RythisiesEidopoiseon from './rythisies-eidopoiseon.js';
import { dimiourgise_ypiresies_eidopoiseon } from './sindesi.js';
import type { EidopoiisiYpiresies } from './eidopoiiseis-typoi.js';
import { enimerose_rytheseis, xrisiApothekisis } from '../apothiki/index.js';
import { xrisiPeriballontos } from '../periballon/provolos.js';
import { fortose_mathimata_apo_apothiki, fortose_xartis_apo_apothiki } from '../ypiresies/index.js';
import { draft_apo_rytheseis } from '../programma/programma.js';
import { fortose_dedomena_planou, ypologise_koino_programma } from '../programma/koino-programma.js';

export interface EidopoiiseisRouteProps {
  readonly ypiresiesEidopoiseon?: EidopoiisiYpiresies | undefined;
}

export default function EidopoiiseisRoute({ ypiresiesEidopoiseon }: EidopoiiseisRouteProps) {
  const periballon = xrisiPeriballontos();
  const ypiresies = useMemo(
    () => ypiresiesEidopoiseon ?? dimiourgise_ypiresies_eidopoiseon(undefined, periballon.rologi),
    [ypiresiesEidopoiseon, periballon.rologi]
  );
  const { kodikosMathimatos, proodhos, rytheseis, ananeose } = xrisiApothekisis();
  const profilId = rytheseis.energoProfilId;
  const [context, setContext] = useState<{ readonly courseTitle: string; readonly sectionTitle: string } | undefined>();
  const [programma, setProgramma] = useState<Programma | null>(null);
  const [sfalmaPlanou, setSfalmaPlanou] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      const dedomena = await fortose_dedomena_planou(periballon.apothiki, rytheseis);
      if (!active) return;
      const computed = ypologise_koino_programma(dedomena, draft_apo_rytheseis(rytheseis), periballon.rologi);
      setProgramma(computed.programma);
      setSfalmaPlanou(computed.sfalmaProgrammatos);

      if (!kodikosMathimatos) { setContext(undefined); return; }
      const [courses, chartState] = await Promise.all([
        fortose_mathimata_apo_apothiki(periballon.apothiki, profilId),
        fortose_xartis_apo_apothiki(periballon.apothiki, kodikosMathimatos, profilId),
      ]);
      if (!active) return;
      const courseTitle = courses.katastasi === 'etimo'
        ? courses.dedomena.find((course) => course.kodikos === kodikosMathimatos)?.titlos
        : undefined;
      const chart = chartState.katastasi === 'etimo' ? chartState.dedomena : undefined;
      const nextSection = chart?.enotites.find((section) => !proodhos.aristeiesEnotiton.includes(section.id));
      setContext(courseTitle && nextSection
        ? { courseTitle, sectionTitle: nextSection.titlos }
        : undefined);
    })().catch((aitia: unknown) => {
      if (!active) return;
      setProgramma(null);
      setSfalmaPlanou(aitia instanceof Error ? aitia.message : 'άγνωστη αιτία');
    });
    return () => { active = false; };
  }, [periballon.apothiki, periballon.rologi, kodikosMathimatos, proodhos, rytheseis, profilId]);

  const onAllagiRythmiseon = useCallback(
    async (patch: {
      readonly einaiEidopoieseis?: boolean;
      readonly leptaEidopoiseon?: number;
      readonly idiotikoiTitloiEidopoiseon?: boolean;
    }) => {
      const saved = await enimerose_rytheseis(periballon.apothiki, patch);
      if (!saved.ok) throw new Error(saved.sfalma.minima);
      await ananeose?.();
    },
    [periballon.apothiki, ananeose],
  );

  const label = context ? `${context.courseTitle} · ${context.sectionTitle}` : '';
  return (
    <>
      {sfalmaPlanou !== null && (
        <p role="alert" className="karta-ypokeimeno" data-testid="eidopoiseis-sfalma-planou">
          Το πλάνο μελέτης δεν υπολογίστηκε, οπότε δεν μπορούν να προγραμματιστούν υπενθυμίσεις: {sfalmaPlanou}
        </p>
      )}
      <RythisiesEidopoiseon
        ypiresies={ypiresies}
        onoma={label}
        context={context}
        programma={programma}
        arxikesEnergies={rytheseis.einaiEidopoieseis}
        arxikaLepta={rytheseis.leptaEidopoiseon}
        arxikoiIdiotikoiTitloi={rytheseis.idiotikoiTitloiEidopoiseon === true}
        rologi={periballon.rologi}
        onAllagiRythmiseon={onAllagiRythmiseon}
      />
    </>
  );
}
