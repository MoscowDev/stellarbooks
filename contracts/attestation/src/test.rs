use super::*;
use soroban_sdk::testutils::{Address as _, Events as _};

fn setup() -> (Env, Address, Address) {
    let env = Env::default();
    let id = env.register(Attestation, ());
    let publisher = Address::generate(&env);
    (env, id, publisher)
}

#[test]
fn registration() {
    let (e, id, p) = setup();
    let c = AttestationClient::new(&e, &id);
    assert!(!c.registered(&p));
    assert!(c.try_register(&p).is_err());
    c.mock_all_auths().register(&p);
    assert_eq!(e.events().all().events().len(), 1);
    assert!(c.registered(&p));
    assert_eq!(
        c.mock_all_auths().try_register(&p),
        Err(Ok(Error::AlreadyRegistered))
    );
}

#[test]
fn publication_and_verification() {
    let (e, id, p) = setup();
    let c = AttestationClient::new(&e, &id);
    let hash = BytesN::from_array(&e, &[1; 32]);
    c.mock_all_auths().register(&p);
    let record = c.mock_all_auths().publish(&p, &1, &2, &hash);
    assert_eq!(e.events().all().events().len(), 1);
    assert_eq!(record.ledger, e.ledger().sequence());
    assert_eq!(c.get(&p, &1, &2), Some(record));
    assert!(c.verify(&p, &1, &2, &hash));
    assert!(!c.verify(&p, &1, &2, &BytesN::from_array(&e, &[2; 32])));
}

#[test]
fn requires_publisher_signature() {
    let (e, id, p) = setup();
    let c = AttestationClient::new(&e, &id);
    c.mock_all_auths().register(&p);
    assert!(c
        .try_publish(&p, &1, &2, &BytesN::from_array(&e, &[1; 32]))
        .is_err());
    assert!(c.get(&p, &1, &2).is_none());
}

#[test]
fn unknown_and_invalid_periods() {
    let (e, id, p) = setup();
    let c = AttestationClient::new(&e, &id);
    let hash = BytesN::from_array(&e, &[1; 32]);
    assert_eq!(c.get(&p, &1, &2), None);
    assert!(!c.verify(&p, &1, &2, &hash));
    assert_eq!(
        c.mock_all_auths().try_publish(&p, &1, &2, &hash),
        Err(Ok(Error::Unregistered))
    );
    c.mock_all_auths().register(&p);
    for (a, b) in [(0, 2), (2, 1)] {
        assert_eq!(
            c.mock_all_auths().try_publish(&p, &a, &b, &hash),
            Err(Ok(Error::InvalidPeriod))
        );
    }
}

#[test]
fn append_only_per_publisher() {
    let (e, id, p) = setup();
    let c = AttestationClient::new(&e, &id);
    let hash = BytesN::from_array(&e, &[1; 32]);
    let other = BytesN::from_array(&e, &[2; 32]);
    c.mock_all_auths().register(&p);
    c.mock_all_auths().publish(&p, &1, &2, &hash);
    assert_eq!(
        c.mock_all_auths().try_publish(&p, &1, &2, &other),
        Err(Ok(Error::Duplicate))
    );
    c.mock_all_auths().publish(&p, &3, &4, &other);
    let q = Address::generate(&e);
    c.mock_all_auths().register(&q);
    c.mock_all_auths().publish(&q, &1, &2, &other);
    assert!(c.verify(&p, &1, &2, &hash));
    assert!(c.verify(&q, &1, &2, &other));
}
