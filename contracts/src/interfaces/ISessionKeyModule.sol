// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

uint8 constant PERMISSION_PAY = 1;
uint8 constant PERMISSION_HOLD = 2;

interface ISessionKeyModule {
    struct Session {
        uint64 expiresAt;
        uint8 permissions;
        bool revoked;
        uint128 spendCap;
        uint128 spent;
    }

    event GuardSet(address indexed guard);
    event SessionGranted(
        address indexed key,
        uint64 expiresAt,
        uint8 permissions,
        uint128 spendCap
    );
    event SessionRevoked(address indexed key);

    error GuardAlreadySet();
    error NotGuard();
    error InvalidKey();
    error InvalidExpiry();
    error InvalidPermissions();
    error UnknownSession(address key);
    error SessionExpired(address key);
    error SessionRevokedError(address key);
    error MissingPermission(address key, uint8 permission);
    error SpendCapExceeded(address key, uint256 requested, uint256 cap);

    function authorize(address key, uint8 permission, uint256 amount) external;
    function isActive(address key) external view returns (bool);
    function session(address key) external view returns (Session memory);
}
