import dns from "node:dns/promises";

export type DnsAddressEntry = {
  address: string;
  family: number;
};

export type DnsResolver = (hostname: string) => Promise<DnsAddressEntry[]>;

export const productionDnsResolver: DnsResolver = async (hostname: string) => {
  return dns.lookup(hostname, {
    all: true,
    verbatim: true
  });
};
