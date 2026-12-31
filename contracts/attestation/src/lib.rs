#![no_std]
use soroban_sdk::{
    contract, contracterror, contractevent, contractimpl, contracttype, Address, BytesN, Env,
};

#[contract]
pub struct Attestation;

#[contracttype]
#[derive(Clone)]
enum Key {
    Publisher(Address),
    Period(Address, u32, u32),
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Checkpoint {
    pub digest: BytesN<32>,
    pub ledger: u32,
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq)]
#[repr(u32)]
pub enum Error {
    AlreadyRegistered = 1,
    Unregistered = 2,
    InvalidPeriod = 3,
    Duplicate = 4,
}

#[contractevent]
pub struct Registered {
    #[topic]
    pub publisher: Address,
}

#[contractevent]
pub struct Published {
    #[topic]
    pub publisher: Address,
    #[topic]
    pub start: u32,
    #[topic]
    pub end: u32,
    pub digest: BytesN<32>,
}

#[contractimpl]
impl Attestation {
    pub fn register(env: Env, publisher: Address) -> Result<(), Error> {
        publisher.require_auth();
        let store = env.storage().persistent();
        let key = Key::Publisher(publisher.clone());
        if store.has(&key) {
            return Err(Error::AlreadyRegistered);
        }
        store.set(&key, &true);
        Registered { publisher }.publish(&env);
        Ok(())
    }

    pub fn registered(env: Env, publisher: Address) -> bool {
        env.storage().persistent().has(&Key::Publisher(publisher))
    }

    pub fn publish(
        env: Env,
        publisher: Address,
        start: u32,
        end: u32,
        digest: BytesN<32>,
    ) -> Result<Checkpoint, Error> {
        publisher.require_auth();
        if start == 0 || end < start {
            return Err(Error::InvalidPeriod);
        }
        if !Self::registered(env.clone(), publisher.clone()) {
            return Err(Error::Unregistered);
        }
        let store = env.storage().persistent();
        let key = Key::Period(publisher.clone(), start, end);
        if store.has(&key) {
            return Err(Error::Duplicate);
        }
        let entry = Checkpoint {
            digest: digest.clone(),
            ledger: env.ledger().sequence(),
        };
        store.set(&key, &entry);
        Published {
            publisher,
            start,
            end,
            digest,
        }
        .publish(&env);
        Ok(entry)
    }

    pub fn get(env: Env, publisher: Address, start: u32, end: u32) -> Option<Checkpoint> {
        env.storage()
            .persistent()
            .get(&Key::Period(publisher, start, end))
    }

    pub fn verify(env: Env, publisher: Address, start: u32, end: u32, digest: BytesN<32>) -> bool {
        Self::get(env, publisher, start, end).is_some_and(|v| v.digest == digest)
    }
}

#[cfg(test)]
mod test;
