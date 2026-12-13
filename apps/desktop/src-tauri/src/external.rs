//! Allow-list for links handed to the system browser: https on the Matrix account host only.
use url::Url;

const ALLOWED_HOSTS: [&str; 1] = ["account.matrix.org"];

#[derive(Debug, PartialEq, Eq)]
pub enum ExternalUrlError {
    Malformed,
    NotAllowed,
}

pub fn parse_external_url(raw: &str) -> Result<Url, ExternalUrlError> {
    let url = Url::parse(raw).map_err(|_| ExternalUrlError::Malformed)?;
    let host_allowed = url.host_str().is_some_and(|host| ALLOWED_HOSTS.contains(&host));
    let plain = url.scheme() == "https" && url.username().is_empty() && url.password().is_none();
    if plain && host_allowed && url.port().is_none() {
        Ok(url)
    } else {
        Err(ExternalUrlError::NotAllowed)
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn accepts_https_on_the_account_host() {
        assert!(parse_external_url("https://account.matrix.org/account/").is_ok());
    }

    #[test]
    fn rejects_other_schemes_hosts_and_lookalikes() {
        for raw in [
            "http://account.matrix.org/",
            "https://account.matrix.org.evil.example/",
            "https://evil.example/account.matrix.org",
            "https://user@account.matrix.org/",
            "https://account.matrix.org:8443/",
            "file:///etc/passwd",
            "javascript:alert(1)",
        ] {
            assert_eq!(parse_external_url(raw), Err(ExternalUrlError::NotAllowed), "{raw}");
        }
    }

    #[test]
    fn reports_malformed_input() {
        assert_eq!(parse_external_url("not a url"), Err(ExternalUrlError::Malformed));
    }
}
