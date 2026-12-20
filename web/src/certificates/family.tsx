import { Fragment } from 'react'
import { Heading, Hr, Ml, PartyTable, Rows, dt, sexLabel, v, type Row } from './layout'
import { pd, pv, coupleRows } from './couple'
import type { MemberBundle, Rec } from './types'

// Family and member blocks of the Aalmasthithi and Transfer certificates (spec §4.18–§4.19).

const join = (sep: string, ...parts: string[]) => parts.filter(Boolean).join(sep)

/** Family rows. `ward` overrides the ward text (the Transfer certificate shows the ward recorded on the transfer). */
export function FamilyRows({ f, ward }: { f: Rec | null; ward?: string }) {
  const book = join('/', v(f, 'registerBookNo'), v(f, 'registerPageNo'))
  const rows: Row[] = [
    ['Aalmasthithi No', v(f, 'familyNo')],
    ['Aalmasthithi Book/Page', book],
    ['Ward/House No.', join('/', ward ?? join('. ', v(f, 'wardNo'), v(f, 'wardIdTitle')), v(f, 'houseNo'))],
    ['Family Name', <>{v(f, 'name')}{v(f, 'nameMalayalam') && <> (<Ml>{v(f, 'nameMalayalam')}</Ml>)</>}</>],
    ['Head of Family', v(f, 'headPerson')],
    ["Head person's Father", v(f, 'headFatherName')],
    ["Head person's Mother", v(f, 'headMotherName')],
    ['Wife/Husband Details (Name, Diocese,Parish, House Name, father-Mother)', v(f, 'headSpouseDetails')],
    ['Place', v(f, 'place')],
    ['Address', v(f, 'address')],
    ['Phone No.', v(f, 'phone')],
    ['Residing From, and Date', v(f, 'residingFrom')],
    ['Notes', v(f, 'notes')],
  ]
  return <Rows rows={rows} />
}

function BaptismRecords({ r }: { r: Rec }) {
  return (
    <>
      <Heading>BAPTISM RECORDS</Heading>
      <Rows
        rows={[
          ['Registration No', v(r, 'registrationNo')],
          ['Family Name', v(r, 'houseName')],
          ['Baptismal Name', v(r, 'baptismName')],
          ['Civil Name', v(r, 'petName')],
          ['Male / Female', sexLabel(r.gender)],
          ['Name of Father', v(r, 'fatherName')],
          ['Name of Mother', v(r, 'motherName')],
          ['Parish', v(r, 'parish')],
          ['Diocese', v(r, 'diocese')],
          ['Place of Birth', v(r, 'placeOfBirth')],
          ['Date of Birth', dt(r.dateOfBirth)],
          ['Place of Baptism', v(r, 'baptisedAt')],
          ['Date of Baptism', dt(r.dateOfBaptism)],
          ['Godfather :Name, Parish, Family', v(r, 'godfather')],
          ['Godmother :Name, Parish, Family', v(r, 'godmother')],
          ['Baptised By', v(r, 'baptisedBy')],
        ]}
      />
    </>
  )
}

function ConfirmationRecords({ r }: { r: Rec }) {
  return (
    <>
      <Heading>CONFIRMATION RECORDS</Heading>
      <Rows
        rows={[
          ['Registration No.', v(r, 'registrationNo')],
          ['Date of Confirmation', dt(r.dateOfConfirmation)],
          ['Place of Confirmation', v(r, 'placeOfConfirmation')],
          ['Minister', v(r, 'minister')],
          ['Godfather ,Mother', v(r, 'godparent')],
        ]}
      />
    </>
  )
}

function CommunionRecords({ r }: { r: Rec }) {
  return (
    <>
      <Heading>H. COMMUNION RECORDS</Heading>
      <Rows
        rows={[
          ['Registration No.', v(r, 'registrationNo')],
          ['Date of Holy Communion', dt(r.dateOfCommunion)],
          ['Place of Holy Communion', v(r, 'placeOfCommunion')],
          ['Minister', v(r, 'minister')],
        ]}
      />
    </>
  )
}

/** Marriage of a member; the member's own confirmation date fills their side (the record itself has none). */
function MarriageRecords({ r, person }: { r: Rec; person: Rec | null }) {
  const own = String(r._role ?? '').toLowerCase().startsWith('bride') ? 'bride' : 'groom'
  return (
    <>
      <Heading>MARRIAGE RECORDS</Heading>
      <Rows rows={[['Registration No', v(r, 'registrationNo')]]} />
      <PartyTable
        rows={coupleRows([
          ['House Name', (s) => pv(r, s, 'houseName')],
          ['Baptismal Name', (s) => pv(r, s, 'baptismName')],
          ['Official Name', (s) => pv(r, s, 'civilName')],
          ['Date of Birth', (s) => pd(r, s, 'dateOfBirth')],
          ['Date of Baptism', (s) => pd(r, s, 'dateOfBaptism')],
          ['Date of Confirmation', (s) => (s === own ? dt(person?.confirmationDate) : '')],
          ['Name of Father', (s) => pv(r, s, 'fatherName')],
          ['Name of Mother', (s) => pv(r, s, 'motherName')],
          ['Parish', (s) => pv(r, s, 'parish')],
          ['Diocese', (s) => pv(r, s, 'diocese')],
        ])}
      />
      <Rows
        rows={[
          ['Date of Marriage', dt(r.dateOfMarriage)],
          ['Place of Marriage', v(r, 'placeOfMarriage')],
          ['Minister', v(r, 'blessedBy')],
          ['Witnesses 1', v(r, 'witness1')],
          ['Witnesses 2', v(r, 'witness2')],
        ]}
      />
    </>
  )
}

/** "Members" section: one block per member with their register entries, in a fixed order. */
export function MemberBlocks({ members }: { members: MemberBundle[] | null }) {
  if (!members?.length) return null
  return (
    <>
      <Heading rule>Members</Heading>
      {members.map((m, i) => {
        const p = m.person
        const reg = (k: string) => m.registers?.[k] ?? []
        const contact = join(', ', v(p, 'mobile'), v(p, 'phone'), v(p, 'email'))
        return (
          <Fragment key={v(p, 'id') || i}>
            <Heading>MEMBER {i + 1}</Heading>
            <Rows
              rows={[
                ['Name', <>{v(p, 'name')}{v(p, 'nameMalayalam') && <> (<Ml>{v(p, 'nameMalayalam')}</Ml>)</>}</>],
                ['Family Position', v(p, 'familyPosition')],
                ['Phone No. E-mail', contact],
                ['Pious Asso.Membership', v(p, 'piousAssociations')],
                ['Religious Study', v(p, 'religiousStudy')],
                ['Education', v(p, 'education')],
                ['Blood group', v(p, 'bloodGroup')],
                ['Occupation', v(p, 'occupation')],
              ]}
            />
            {reg('baptisms').map((r) => <BaptismRecords key={v(r, 'id')} r={r} />)}
            {reg('confirmations').map((r) => <ConfirmationRecords key={v(r, 'id')} r={r} />)}
            {reg('communions').map((r) => <CommunionRecords key={v(r, 'id')} r={r} />)}
            {reg('marriages').map((r) => <MarriageRecords key={v(r, 'id')} r={r} person={p} />)}
            <Hr />
          </Fragment>
        )
      })}
    </>
  )
}
