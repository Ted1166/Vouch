// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {IERC20} from "../interfaces/IERC20.sol";

library SafeToken {
    error TokenCallFailed();

    function safeTransfer(IERC20 token, address to, uint256 amount) internal {
        _call(address(token), abi.encodeCall(IERC20.transfer, (to, amount)));
    }

    function safeTransferFrom(
        IERC20 token,
        address from,
        address to,
        uint256 amount
    ) internal {
        _call(
            address(token),
            abi.encodeCall(IERC20.transferFrom, (from, to, amount))
        );
    }

    function _call(address token, bytes memory data) private {
        if (token.code.length == 0) revert TokenCallFailed();
        (bool ok, bytes memory result) = token.call(data);
        if (!ok) revert TokenCallFailed();
        if (result.length != 0) {
            if (result.length < 32 || !abi.decode(result, (bool)))
                revert TokenCallFailed();
        }
    }
}
