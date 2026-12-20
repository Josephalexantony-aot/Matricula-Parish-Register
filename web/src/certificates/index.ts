import type { ComponentType } from 'react'
import type { TemplateProps } from './types'
import Aalmasthithi from './aalmasthithi'
import Baptism from './baptism'
import Betrothal from './betrothal'
import Birth from './birth'
import Communion from './communion'
import Community from './community'
import Conduct from './conduct'
import Confirmation from './confirmation'
import Death from './death'
import Godparent from './godparent'
import Marriage from './marriage'
import MarriageCivil from './marriageCivil'
import MarriageConfirmed from './marriageConfirmed'
import NocBetrothal from './nocBetrothal'
import NocMarriage from './nocMarriage'
import ParishionerCert from './parishioner'
import PreMarriage from './preMarriage'
import Transfer from './transfer'

/** Certificate type key (api/Certificates/CertificateTypes.cs) → printed layout. */
export const templates: Record<string, ComponentType<TemplateProps>> = {
  baptism: Baptism,
  birth: Birth,
  communion: Communion,
  confirmation: Confirmation,
  nocBetrothal: NocBetrothal,
  betrothal: Betrothal,
  nocMarriage: NocMarriage,
  marriage: Marriage,
  marriageConfirmed: MarriageConfirmed,
  marriageCivil: MarriageCivil,
  death: Death,
  transfer: Transfer,
  aalmasthithi: Aalmasthithi,
  godparent: Godparent,
  conduct: Conduct,
  parishioner: ParishionerCert,
  community: Community,
  preMarriage: PreMarriage,
}

export type { CertificateBundle } from './types'
