// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Owned} from "./libraries/Owned.sol";
import {
    ISessionKeyModule,
    PERMISSION_PAY,
    PERMISSION_HOLD
} from "./interfaces/ISessionKeyModule.sol";

contract SessionKeyModule is Owned, ISessionKeyModule {
    address public guard;

    mapping(address => Session) private _sessions;

    modifier onlyGuard() {
        if (msg.sender != guard) revert NotGuard();
        _;
    }

    constructor(address initialOwner) Owned(initialOwner) {}

    function setGuard(address guard_) external onlyOwner {
        if (guard != address(0)) revert GuardAlreadySet();
        if (guard_ == address(0)) revert InvalidKey();
        guard = guard_;
        emit GuardSet(guard_);
    }

    function grant(
        address key,
        uint64 expiresAt,
        uint8 permissions,
        uint128 spendCap
    ) external onlyOwner {
        if (key == address(0) || key == owner) revert InvalidKey();
        if (expiresAt <= block.timestamp) revert InvalidExpiry();
        if (
            permissions == 0 || permissions > (PERMISSION_PAY | PERMISSION_HOLD)
        ) revert InvalidPermissions();
        _sessions[key] = Session({
            expiresAt: expiresAt,
            permissions: permissions,
            revoked: false,
            spendCap: spendCap,
            spent: 0
        });
        emit SessionGranted(key, expiresAt, permissions, spendCap);
    }

    function revoke(address key) external onlyOwner {
        Session storage s = _sessions[key];
        if (s.expiresAt == 0) revert UnknownSession(key);
        s.revoked = true;
        emit SessionRevoked(key);
    }

    function authorize(
        address key,
        uint8 permission,
        uint256 amount
    ) external onlyGuard {
        Session storage s = _sessions[key];
        if (s.expiresAt == 0) revert UnknownSession(key);
        if (s.revoked) revert SessionRevokedError(key);
        if (block.timestamp >= s.expiresAt) revert SessionExpired(key);
        if (s.permissions & permission == 0)
            revert MissingPermission(key, permission);
        if (amount != 0) {
            uint256 total = uint256(s.spent) + amount;
            if (total > s.spendCap)
                revert SpendCapExceeded(key, total, s.spendCap);
            s.spent = uint128(total);
        }
    }

    function isActive(address key) external view returns (bool) {
        Session storage s = _sessions[key];
        return s.expiresAt != 0 && !s.revoked && block.timestamp < s.expiresAt;
    }

    function session(address key) external view returns (Session memory) {
        return _sessions[key];
    }
}
